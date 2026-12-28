# AI Diagnostic Co-Pilot for Lung Scan Analysis

**A role-based clinical decision-support application for chest X-ray workflows (Admin, Doctor, Patient).**

> **Medical Disclaimer**: This software is an academic prototype and clinical workflow system. AI inference endpoints return `not_configured` until connected to a separate Python ML service. All clinical decisions remain solely with qualified physicians.

---

## 1. Architecture & Technology Stack

- **Frontend (`frontend/`)**: React 18, Vite 5, React Router 6, Tailwind CSS (JavaScript/JSX only)
- **Backend (`backend/`)**: Node.js 20+, Express.js, Mongoose ODM, Multer, JWT, bcryptjs
- **Database (`mongo`)**: MongoDB 7.0 + MongoDB GridFS (`xrays` bucket)
- **Orchestration**: Docker Compose (`mongo`, `backend`, `frontend`)
- **Future AI Services (`ml/`)**: Separate Python HTTP services configured via `DENSENET_SERVICE_URL`, `GRADCAM_SERVICE_URL`, and `VQA_SERVICE_URL`

---

## 2. User Roles & Workflows

- **Admin**: Manages doctor accounts (create/edit/activate/deactivate), monitors patients/requests/scans/reports in read-only oversight mode, views audit logs, audits patient identity links, and persists facility settings.
- **Doctor**: Reviews incoming examination requests, opens patient charts, uploads chest X-rays, inspects original radiographs via authenticated binary streaming, updates medical records, drafts diagnostic reports, and explicitly controls report release to patients.
- **Patient**: Registers with email/password, maintains profile, browses doctors, submits examination requests, uploads standalone private X-rays or shares/attaches X-rays for accepted consultations, and views physician-released reports.

---

## 3. Running with Docker Compose

1. Create environment configuration:
   ```powershell
   copy .env.example .env
   ```
   *(For local Docker MongoDB, keep `MONGODB_URI=mongodb://admin:password123@mongo:27017/lung_copilot?authSource=admin`.)*

2. Build and start all services:
   ```powershell
   docker compose up --build
   ```

3. Access:
   - **Frontend**: http://localhost:5173
   - **Backend Health**: http://localhost:8000/api/health
   - **MongoDB**: `localhost:27017`

*(Optional development seed: set `ENABLE_DEMO_SEED=true` in `.env` for non-production synthetic demo accounts.)*

---

## 4. Running Without Docker (Local Dev & Tests)

### Backend
```powershell
cd backend
npm install
npm run dev
```

### Frontend
```powershell
cd frontend
npm install
npm run dev
```

### Verification Commands
```powershell
# Backend tests (point MONGODB_URI to an isolated test database)
cd backend
$env:MONGODB_URI="mongodb://127.0.0.1:27017/lung_copilot_test"
$env:NODE_ENV="test"
npm test

# Frontend ESLint & production build
cd frontend
npm run lint
npm run build
```
