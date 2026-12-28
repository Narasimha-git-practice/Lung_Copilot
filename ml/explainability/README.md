# ml/explainability/

This directory contains Grad-CAM and other explainability implementations.

## Planned Contents (Module 4)

- `gradcam.py` — Gradient-weighted Class Activation Mapping
- `gradcam_plus_plus.py` — Improved Grad-CAM++ variant
- `overlay.py` — Heatmap overlay on original X-ray
- `batch_gradcam.py` — Batch processing for multiple scans

## Grad-CAM Overview

Grad-CAM generates visual explanations by using the gradients of the target
class flowing into the final convolutional layer to produce a coarse
localization map highlighting the important regions in the image.

```
Input X-ray
     ↓
DenseNet-121
     ↓
Final Conv Layer → Grad-CAM
     ↓
Heatmap Overlay
     ↓
Doctor Review
```

## Integration Point

The `backend/app/services/prediction_service.py` will call
`ml/inference/predict.py` which will use `ml/explainability/gradcam.py`
to generate heatmaps alongside predictions.
