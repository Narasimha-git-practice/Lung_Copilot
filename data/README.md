# Data Directory

This directory holds all dataset files for the project.

## Structure

### `raw/`
Original, unmodified datasets as downloaded from their source.
- NIH ChestX-ray14 images
- CheXpert dataset
- COVID-19 Radiography Dataset
- RSNA Pneumonia images

**⚠️ NEVER commit raw medical images to Git.**
This directory is in `.gitignore`.

### `processed/`
Preprocessed and augmented versions of the raw data:
- Resized to 224×224 PNG
- Normalized pixel values
- Train/val/test split folders

**⚠️ Also in `.gitignore`.**

### `metadata/`
CSV and JSON metadata files:
- `labels.csv` — Ground truth labels for all images
- `train_split.csv`, `val_split.csv`, `test_split.csv`
- `class_weights.json` — Computed class frequencies for loss weighting
- Patient demographic metadata (de-identified)

These small metadata files **may** be committed if they contain no PHI.

## Setup Instructions

1. Download dataset from the official source.
2. Place raw files in `data/raw/<dataset-name>/`.
3. Run the preprocessing script (Module 2):
   ```bash
   python ml/preprocessing/preprocess.py --input data/raw/ --output data/processed/
   ```
