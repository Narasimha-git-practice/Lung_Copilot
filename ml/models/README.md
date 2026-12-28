# ml/models/

This directory contains CNN architecture definitions.

## Planned Contents (Module 3)

- `densenet121.py` — DenseNet-121 adapted for multi-label classification
- `resnet50.py` — ResNet-50 alternative backbone
- `base_model.py` — Abstract base class for all model architectures

## Architecture Notes

### DenseNet-121 (Primary)
- Pretrained on ImageNet
- Final fully-connected layer replaced: 1024 → 7 (one output per condition)
- Sigmoid activation for multi-label classification (not softmax)
- Supports multi-label output (patient can have multiple conditions simultaneously)

### ResNet-50 (Alternative)
- Lighter model, faster inference
- Suitable for deployment in resource-constrained environments

## DO NOT place training code here
Training scripts belong in `ml/training/`.
Model architecture files should only define the model class.
