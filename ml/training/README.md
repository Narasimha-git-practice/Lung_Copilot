# ml/training/

This directory contains all model training scripts.

## Planned Contents (Module 3)

- `train.py` — Main training entry point (CLI)
- `trainer.py` — Training loop with validation
- `loss.py` — Binary cross-entropy loss for multi-label classification
- `optimizer.py` — AdamW + cosine annealing scheduler
- `checkpoint.py` — Model checkpointing and resume logic
- `config.yaml` — Training hyperparameter configuration

## Training Strategy

- Transfer learning from ImageNet pretrained weights
- Phase 1: Freeze backbone, train classification head (5 epochs)
- Phase 2: Unfreeze all layers, fine-tune end-to-end (remaining epochs)
- Early stopping on validation AUC-ROC
- Mixed precision training (FP16) for faster GPU utilization

## Saved Checkpoints

Model checkpoints will be saved to: `models/checkpoints/`
Production weights will be exported to: `models/production/`

## Running Training (Future)
```bash
cd ml
python training/train.py --config training/config.yaml --epochs 50
```
