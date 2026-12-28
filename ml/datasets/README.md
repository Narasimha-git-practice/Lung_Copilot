# ml/datasets/

This directory contains dataset management code and utilities.

## Planned Contents (Module 2)

- Dataset loader classes for each of the 7 target conditions
- Dataset registry (mapping condition names → file paths)
- Train / validation / test split utilities
- Class weighting for imbalanced datasets

## Data Sources (to be configured)

- NIH ChestX-ray14
- CheXpert
- COVID-19 Radiography Dataset
- RSNA Pneumonia Detection Challenge
- JSRT Database (Tuberculosis / Nodules)

## Important

Never commit raw medical imaging data to this repository.
Store dataset paths in environment variables or a local config file.
See `data/` directory for where to place raw files.
