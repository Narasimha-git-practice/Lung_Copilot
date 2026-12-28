# ml/evaluation/

This directory contains model evaluation scripts and metric calculations.

## Planned Contents (Module 3)

- `metrics.py` — AUC-ROC, precision, recall, F1 per class
- `evaluate.py` — Full evaluation run on held-out test set
- `confusion_matrix.py` — Per-class confusion matrix visualization
- `calibration.py` — Probability calibration (Platt scaling)
- `benchmarks/` — Reference metrics from published literature

## Key Metrics

| Metric | Description |
|--------|-------------|
| AUC-ROC | Primary metric per condition (target: > 0.85) |
| Sensitivity | True positive rate (critical for medical use) |
| Specificity | True negative rate |
| F1 Score | Harmonic mean of precision and recall |
| Calibration | Reliability of probability estimates |

## Target Performance (Module 3 Goal)

- Overall AUC-ROC: ≥ 0.85 across all 7 conditions
- Pneumonia sensitivity: ≥ 0.90
