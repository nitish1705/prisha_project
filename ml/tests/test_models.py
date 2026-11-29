import pytest
import torch
import torch.nn as nn
from ml.src.models import LSTMBaseline, GRUBaseline, HybridLSTMGRU, build_model, MODEL_REGISTRY

def test_lstm_baseline_forward_shapes():
    batch_size = 8
    seq_len = 12
    input_dim = 80 # Missingness-aware 40 + 40
    hidden_dim = 64

    model = LSTMBaseline(
        input_dim=input_dim,
        hidden_dim=hidden_dim,
        num_layers=2,
        fc_dim=32,
        dropout=0.2
    )

    x = torch.randn(batch_size, seq_len, input_dim)
    logits, probs, hidden = model(x)

    # Validate output tensor dimensions
    assert logits.shape == (batch_size, 1)
    assert probs.shape == (batch_size, 1)
    assert hidden.shape == (batch_size, hidden_dim)

    # Probabilities must be strictly bounded in [0, 1]
    assert torch.all(probs >= 0.0)
    assert torch.all(probs <= 1.0)

def test_lstm_ablation_dimension():
    # Baseline A: input_dim = 40 (imputed only, no mask)
    model = LSTMBaseline(input_dim=40, hidden_dim=32, num_layers=1)
    x = torch.randn(4, 12, 40)
    logits, probs, _ = model(x)
    assert logits.shape == (4, 1)
    assert probs.shape == (4, 1)

def test_lstm_gradient_backpropagation():
    model = LSTMBaseline(input_dim=80, hidden_dim=32, num_layers=2)
    optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)
    criterion = nn.BCEWithLogitsLoss()

    x = torch.randn(8, 12, 80)
    y = torch.tensor([[0.0], [1.0], [0.0], [1.0], [0.0], [0.0], [1.0], [0.0]])

    optimizer.zero_grad()
    logits, _, _ = model(x)
    loss = criterion(logits, y)
    loss.backward()

    # Verify all layers received gradients
    for name, param in model.named_parameters():
        assert param.grad is not None, f"Gradient missing for parameter {name}"
        assert not torch.isnan(param.grad).any(), f"NaN gradient detected in {name}"

def test_lstm_hardware_device():
    device = torch.device("mps") if torch.backends.mps.is_available() else torch.device("cpu")
    model = LSTMBaseline(input_dim=80).to(device)
    x = torch.randn(2, 12, 80, device=device)
    logits, probs, _ = model(x)
    assert logits.device.type == device.type

def test_gru_baseline_forward_shapes():
    batch_size = 8
    seq_len = 12
    input_dim = 40 # Baseline B (input_dim = 40)
    hidden_dim = 64

    model = GRUBaseline(
        input_dim=input_dim,
        hidden_dim=hidden_dim,
        num_layers=2,
        fc_dim=32,
        dropout=0.2
    )

    x = torch.randn(batch_size, seq_len, input_dim)
    logits, probs, hidden = model(x)

    assert logits.shape == (batch_size, 1)
    assert probs.shape == (batch_size, 1)
    assert hidden.shape == (batch_size, hidden_dim)
    assert torch.all(probs >= 0.0) and torch.all(probs <= 1.0)

def test_gru_gradient_backpropagation():
    model = GRUBaseline(input_dim=40, hidden_dim=32, num_layers=2)
    optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)
    criterion = nn.BCEWithLogitsLoss()

    x = torch.randn(4, 12, 40)
    y = torch.tensor([[0.0], [1.0], [0.0], [1.0]])

    optimizer.zero_grad()
    logits, _, _ = model(x)
    loss = criterion(logits, y)
    loss.backward()

    for name, param in model.named_parameters():
        assert param.grad is not None, f"Gradient missing for parameter {name}"
        assert not torch.isnan(param.grad).any(), f"NaN gradient detected in {name}"

def test_hybrid_lstm_gru_forward_shapes():
    batch_size = 6
    seq_len = 12
    input_dim = 80
    lstm_hidden = 64
    gru_hidden = 48
    fusion_dim = 32

    model = HybridLSTMGRU(
        input_dim=input_dim,
        lstm_hidden_dim=lstm_hidden,
        gru_hidden_dim=gru_hidden,
        num_layers=2,
        fusion_dim=fusion_dim,
        dropout=0.2
    )

    x = torch.randn(batch_size, seq_len, input_dim)
    logits, probs, combined, (h_lstm, h_gru) = model(x)

    assert logits.shape == (batch_size, 1)
    assert probs.shape == (batch_size, 1)
    assert combined.shape == (batch_size, lstm_hidden + gru_hidden)
    assert h_lstm.shape == (batch_size, lstm_hidden)
    assert h_gru.shape == (batch_size, gru_hidden)
    assert torch.all(probs >= 0.0) and torch.all(probs <= 1.0)

def test_hybrid_lstm_gru_gradient_flow():
    model = HybridLSTMGRU(input_dim=40, lstm_hidden_dim=32, gru_hidden_dim=32, num_layers=1)
    optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)
    criterion = nn.BCEWithLogitsLoss()

    x = torch.randn(4, 12, 40)
    y = torch.tensor([[0.0], [1.0], [0.0], [1.0]])

    optimizer.zero_grad()
    logits, _, _, _ = model(x)
    loss = criterion(logits, y)
    loss.backward()

    # Verify both branches received gradients
    lstm_has_grad = any(p.grad is not None and p.grad.abs().sum() > 0 for p in model.lstm_branch.parameters())
    gru_has_grad = any(p.grad is not None and p.grad.abs().sum() > 0 for p in model.gru_branch.parameters())
    fusion_has_grad = any(p.grad is not None and p.grad.abs().sum() > 0 for p in model.fusion.parameters())

    assert lstm_has_grad, "LSTM branch did not receive backpropagation gradients"
    assert gru_has_grad, "GRU branch did not receive backpropagation gradients"
    assert fusion_has_grad, "Fusion head did not receive backpropagation gradients"

def test_build_model_factory():
    expected_models = ["baseline_a", "baseline_b", "baseline_c", "baseline_d", "proposed"]
    assert sorted(list(MODEL_REGISTRY.keys())) == sorted(expected_models)

    for m_name in expected_models:
        model, requires_mask = build_model(m_name, hidden_dim=32, num_layers=1)
        assert isinstance(model, nn.Module)
        
        expected_in_dim = 80 if requires_mask else 40
        assert model.input_dim == expected_in_dim

        # Test forward pass with matching dummy batch
        x = torch.randn(2, 12, expected_in_dim)
        res = model(x)
        logits = res[0]
        probs = res[1]

        assert logits.shape == (2, 1)
        assert probs.shape == (2, 1)
        assert torch.all(probs >= 0.0) and torch.all(probs <= 1.0)

def test_build_model_invalid_name():
    with pytest.raises(ValueError, match="Unknown model_name"):
        build_model("unsupported_random_model")



