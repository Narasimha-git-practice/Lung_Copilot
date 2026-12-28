# ml/inference/

This directory contains production model inference code.

## Planned Contents (Module 3/4)

- `predict.py` — Single-image inference function
- `batch_predict.py` — Batch inference for multiple scans
- `model_loader.py` — Load and cache model weights
- `preprocessing.py` — Input preprocessing for inference (separate from training augmentation)

## Design Principle

Inference code is SEPARATE from training code.
Training augmentation (random flips, rotations) must NOT be applied at inference time.

## Integration with Backend

The FastAPI `PredictionService` (backend/app/services/prediction_service.py)
will import and call functions from this module:

```python
from ml.inference.predict import predict_scan, generate_gradcam
```

## Model Loading

Models will be loaded once at startup (cached in memory).
Multiple concurrent requests will share the same loaded model.
Use thread-safe inference with torch.no_grad().
