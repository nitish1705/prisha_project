"""
PyTorch neural network architectures for early sepsis risk prediction.
Includes:
- LSTMBaseline: Multi-layer Long Short-Term Memory network
- GRUBaseline: Gated Recurrent Unit network
- HybridLSTMGRU: Parallel dual-branch recurrent fusion architecture
"""

import torch
import torch.nn as nn
from typing import Tuple, Dict, Optional

class LSTMBaseline(nn.Module):
    """
    Standard LSTM temporal model for sepsis risk prediction.
    Used for:
      - Baseline A: Imputed features (input_dim = 40)
      - Baseline D: Imputed features + Missingness Mask (input_dim = 80)
    """
    def __init__(
        self,
        input_dim: int = 80,
        hidden_dim: int = 64,
        num_layers: int = 2,
        fc_dim: int = 32,
        dropout: float = 0.3
    ):
        super().__init__()
        self.input_dim = input_dim
        self.hidden_dim = hidden_dim
        self.num_layers = num_layers
        self.fc_dim = fc_dim
        self.dropout_rate = dropout

        # Causal temporal LSTM
        self.lstm = nn.LSTM(
            input_size=input_dim,
            hidden_size=hidden_dim,
            num_layers=num_layers,
            batch_first=True,
            dropout=dropout if num_layers > 1 else 0.0
        )

        # Non-linear classification head
        self.classifier = nn.Sequential(
            nn.Linear(hidden_dim, fc_dim),
            nn.ReLU(),
            nn.Dropout(p=dropout),
            nn.Linear(fc_dim, 1)
        )

    def forward(
        self,
        x: torch.Tensor
    ) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
        """
        Args:
            x: Temporal tensor of shape (batch_size, seq_len, input_dim)
        
        Returns:
            Tuple of:
            - logits: (batch_size, 1) raw unbounded logits
            - probs: (batch_size, 1) sigmoid probability in [0, 1]
            - h_n: (batch_size, hidden_dim) final temporal hidden state
        """
        # lstm_out: (batch_size, seq_len, hidden_dim)
        # h_n: (num_layers, batch_size, hidden_dim)
        lstm_out, (h_n, _) = self.lstm(x)

        # Extract last time-step representation from highest layer
        last_hidden = h_n[-1]  # shape: (batch_size, hidden_dim)

        logits = self.classifier(last_hidden)
        probs = torch.sigmoid(logits)

        return logits, probs, last_hidden


class GRUBaseline(nn.Module):
    """
    Standard GRU temporal model for sepsis risk prediction.
    Used for:
      - Baseline B: Imputed features (input_dim = 40)
    Designed to capture responsive recent temporal dynamics with simplified reset/update gating.
    """
    def __init__(
        self,
        input_dim: int = 80,
        hidden_dim: int = 64,
        num_layers: int = 2,
        fc_dim: int = 32,
        dropout: float = 0.3
    ):
        super().__init__()
        self.input_dim = input_dim
        self.hidden_dim = hidden_dim
        self.num_layers = num_layers
        self.fc_dim = fc_dim
        self.dropout_rate = dropout

        # Causal temporal GRU
        self.gru = nn.GRU(
            input_size=input_dim,
            hidden_size=hidden_dim,
            num_layers=num_layers,
            batch_first=True,
            dropout=dropout if num_layers > 1 else 0.0
        )

        # Non-linear classification head
        self.classifier = nn.Sequential(
            nn.Linear(hidden_dim, fc_dim),
            nn.ReLU(),
            nn.Dropout(p=dropout),
            nn.Linear(fc_dim, 1)
        )

    def forward(
        self,
        x: torch.Tensor
    ) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
        """
        Args:
            x: Temporal tensor of shape (batch_size, seq_len, input_dim)
        
        Returns:
            Tuple of:
            - logits: (batch_size, 1) raw unbounded logits
            - probs: (batch_size, 1) sigmoid probability in [0, 1]
            - h_n: (batch_size, hidden_dim) final temporal hidden state
        """
        # gru_out: (batch_size, seq_len, hidden_dim)
        # h_n: (num_layers, batch_size, hidden_dim)
        gru_out, h_n = self.gru(x)

        # Extract last time-step representation from highest layer
        last_hidden = h_n[-1]  # shape: (batch_size, hidden_dim)

        logits = self.classifier(last_hidden)
        probs = torch.sigmoid(logits)

        return logits, probs, last_hidden


class HybridLSTMGRU(nn.Module):
    """
    Parallel Dual-Branch Hybrid Recurrent Network for Sepsis Risk Prediction.
    Architecture:
      - LSTM Branch: Captures extended multi-hour patient trajectories and longitudinal memory.
      - GRU Branch: Captures responsive recent physiological dynamics.
      - Feature Fusion: Concatenates both representations [h_lstm ; h_gru] into dense projection layers.
    Used for:
      - Baseline C: Imputed features (input_dim = 40)
      - Proposed Model: Imputed features + Missingness Mask (input_dim = 80)
    """
    def __init__(
        self,
        input_dim: int = 80,
        lstm_hidden_dim: int = 64,
        gru_hidden_dim: int = 64,
        num_layers: int = 2,
        fusion_dim: int = 64,
        dropout: float = 0.3
    ):
        super().__init__()
        self.input_dim = input_dim
        self.lstm_hidden_dim = lstm_hidden_dim
        self.gru_hidden_dim = gru_hidden_dim
        self.num_layers = num_layers
        self.fusion_dim = fusion_dim
        self.dropout_rate = dropout

        # 1. Parallel Recurrent Branches
        self.lstm_branch = nn.LSTM(
            input_size=input_dim,
            hidden_size=lstm_hidden_dim,
            num_layers=num_layers,
            batch_first=True,
            dropout=dropout if num_layers > 1 else 0.0
        )

        self.gru_branch = nn.GRU(
            input_size=input_dim,
            hidden_size=gru_hidden_dim,
            num_layers=num_layers,
            batch_first=True,
            dropout=dropout if num_layers > 1 else 0.0
        )

        # 2. Feature Fusion & Classification Head
        total_hidden_dim = lstm_hidden_dim + gru_hidden_dim
        self.fusion = nn.Sequential(
            nn.Linear(total_hidden_dim, fusion_dim),
            nn.ReLU(),
            nn.Dropout(p=dropout),
            nn.Linear(fusion_dim, 1)
        )

    def forward(
        self,
        x: torch.Tensor
    ) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor, Tuple[torch.Tensor, torch.Tensor]]:
        """
        Args:
            x: Temporal tensor of shape (batch_size, seq_len, input_dim)
        
        Returns:
            Tuple of:
            - logits: (batch_size, 1) raw unbounded logits
            - probs: (batch_size, 1) sigmoid risk probability in [0, 1]
            - fused_representation: (batch_size, fusion_dim)
            - (h_lstm, h_gru): individual branch representations
        """
        # LSTM Branch
        _, (h_n_lstm, _) = self.lstm_branch(x)
        h_lstm = h_n_lstm[-1]  # (batch_size, lstm_hidden_dim)

        # GRU Branch
        _, h_n_gru = self.gru_branch(x)
        h_gru = h_n_gru[-1]    # (batch_size, gru_hidden_dim)

        # Concatenation of dual temporal representations
        combined = torch.cat([h_lstm, h_gru], dim=-1)  # (batch_size, lstm_hidden + gru_hidden)

        # Dense fusion projection and classification
        logits = self.fusion(combined)
        probs = torch.sigmoid(logits)

        return logits, probs, combined, (h_lstm, h_gru)


MODEL_REGISTRY = {
    "baseline_a": {
        "description": "Baseline A: Imputation -> LSTM",
        "class": LSTMBaseline,
        "input_dim": 40,
        "requires_missingness_mask": False,
    },
    "baseline_b": {
        "description": "Baseline B: Imputation -> GRU",
        "class": GRUBaseline,
        "input_dim": 40,
        "requires_missingness_mask": False,
    },
    "baseline_c": {
        "description": "Baseline C: Imputation -> LSTM + GRU (Hybrid)",
        "class": HybridLSTMGRU,
        "input_dim": 40,
        "requires_missingness_mask": False,
    },
    "baseline_d": {
        "description": "Baseline D: Imputation + Missingness Mask -> LSTM",
        "class": LSTMBaseline,
        "input_dim": 80,
        "requires_missingness_mask": True,
    },
    "proposed": {
        "description": "Proposed Model: Imputation + Missingness Mask -> LSTM + GRU (Hybrid)",
        "class": HybridLSTMGRU,
        "input_dim": 80,
        "requires_missingness_mask": True,
    },
}


def build_model(
    model_name: str = "proposed",
    input_dim: Optional[int] = None,
    hidden_dim: int = 64,
    num_layers: int = 2,
    fusion_dim: int = 64,
    dropout: float = 0.3
) -> Tuple[nn.Module, bool]:
    """
    Factory function instantiating one of the 5 controlled research configurations.
    
    Args:
        model_name: One of 'baseline_a', 'baseline_b', 'baseline_c', 'baseline_d', 'proposed'.
        input_dim: Optional override of input feature dimension.
        hidden_dim: Hidden dimension for recurrent units.
        num_layers: Number of stacked recurrent layers.
        fusion_dim: Dimension of intermediate feature fusion layer (for hybrid models).
        dropout: Dropout probability.
    
    Returns:
        Tuple of (model_instance, requires_missingness_mask)
    """
    name = model_name.lower().strip()
    if name not in MODEL_REGISTRY:
        raise ValueError(
            f"Unknown model_name '{model_name}'. Supported models: {list(MODEL_REGISTRY.keys())}"
        )

    spec = MODEL_REGISTRY[name]
    in_dim = input_dim if input_dim is not None else spec["input_dim"]
    model_cls = spec["class"]

    if model_cls == HybridLSTMGRU:
        model = HybridLSTMGRU(
            input_dim=in_dim,
            lstm_hidden_dim=hidden_dim,
            gru_hidden_dim=hidden_dim,
            num_layers=num_layers,
            fusion_dim=fusion_dim,
            dropout=dropout
        )
    else:
        model = model_cls(
            input_dim=in_dim,
            hidden_dim=hidden_dim,
            num_layers=num_layers,
            dropout=dropout
        )

    return model, spec["requires_missingness_mask"]



