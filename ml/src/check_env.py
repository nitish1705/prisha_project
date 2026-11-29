"""
Environment and hardware verification script for Sepsis Clinical Decision Support.
Verifies PyTorch, device acceleration (MPS / CUDA / CPU), Pandas, Scikit-learn, FastAPI, Pydantic, and SHAP.
"""
import sys
import platform

def verify_environment():
    print("=" * 60)
    print("Sepsis Prediction Platform: Python Environment Verification")
    print("=" * 60)
    print(f"Python Version: {sys.version}")
    print(f"Platform: {platform.platform()}")
    print("-" * 60)

    # 1. PyTorch & Acceleration
    try:
        import torch
        print(f"✓ PyTorch version: {torch.__version__}")
        if torch.backends.mps.is_available():
            device = torch.device("mps")
            print(f"✓ Apple Silicon MPS acceleration available (using: {device})")
        elif torch.cuda.is_available():
            device = torch.device("cuda")
            print(f"✓ NVIDIA CUDA acceleration available (using: {device})")
        else:
            device = torch.device("cpu")
            print(f"✓ CPU compute engine active (using: {device})")
        
        # Test basic tensor computation on selected device
        x = torch.randn(4, 12, 40, device=device)
        lstm = torch.nn.LSTM(input_size=40, hidden_size=64, batch_first=True).to(device)
        out, _ = lstm(x)
        assert out.shape == (4, 12, 64)
        print("✓ PyTorch tensor & LSTM test passed successfully.")
    except Exception as e:
        print(f"✗ PyTorch verification failed: {e}")
        return False

    # 2. Scientific & Data Libraries
    try:
        import numpy as np
        import pandas as pd
        import scipy
        import sklearn
        import yaml
        print(f"✓ NumPy version: {np.__version__}")
        print(f"✓ Pandas version: {pd.__version__}")
        print(f"✓ SciPy version: {scipy.__version__}")
        print(f"✓ Scikit-Learn version: {sklearn.__version__}")
        print(f"✓ PyYAML version: {yaml.__version__}")
    except Exception as e:
        print(f"✗ Scientific packages verification failed: {e}")
        return False

    # 3. Backend & API Libraries
    try:
        import fastapi
        import uvicorn
        import pydantic
        import sqlalchemy
        print(f"✓ FastAPI version: {fastapi.__version__}")
        print(f"✓ Uvicorn version: {uvicorn.__version__}")
        print(f"✓ Pydantic version: {pydantic.__version__}")
        print(f"✓ SQLAlchemy version: {sqlalchemy.__version__}")
    except Exception as e:
        print(f"✗ Backend libraries verification failed: {e}")
        return False

    # 4. Explainability & Visualization
    try:
        import matplotlib
        import shap
        print(f"✓ Matplotlib version: {matplotlib.__version__}")
        print(f"✓ SHAP version: {shap.__version__}")
    except Exception as e:
        print(f"✗ Visualization / XAI verification failed: {e}")
        return False

    print("=" * 60)
    print("ALL CORE DEPENDENCIES VERIFIED SUCCESSFULLY!")
    print("=" * 60)
    return True

if __name__ == "__main__":
    success = verify_environment()
    sys.exit(0 if success else 1)
