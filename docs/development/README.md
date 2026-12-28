# Development Guide

## Running Tests & Checks

### Backend Integration Tests (Isolated Test DB)
```powershell
cd backend
$env:MONGODB_URI="mongodb://127.0.0.1:27017/lung_copilot_test"
$env:NODE_ENV="test"
npm test
```

### Frontend Lint & Production Build
```powershell
cd frontend
npm run lint
npm run build
```

## Docker Compose Workflow

1. Copy `.env.example` to `.env` at the repository root.
2. Start MongoDB, Express backend, and React Vite frontend:
   ```powershell
   docker compose up --build
   ```
3. Opt-in development demo accounts: set `ENABLE_DEMO_SEED=true` in `.env` (only works when `NODE_ENV !== 'production'`).
