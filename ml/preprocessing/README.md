# ml/preprocessing/

This directory contains all image preprocessing pipelines.

## Planned Contents (Module 2)

- `normalize.py` — ImageNet mean/std normalization for pretrained models
- `augmentation.py` — Albumentations augmentation pipeline (flip, rotate, contrast jitter)
- `dicom_loader.py` — DICOM file reading and windowing
- `resize.py` — Resize to model input dimensions (224×224 for DenseNet/ResNet)
- `dataset_split.py` — Stratified K-Fold split utility

## Key Design Decisions

- Use Albumentations for augmentation (faster than torchvision transforms)
- Apply histogram equalization for low-contrast X-rays
- CLAHE (Contrast Limited Adaptive Histogram Equalization) for image enhancement
