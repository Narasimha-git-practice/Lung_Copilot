# AI Diagnostic Co-Pilot for Lung Scan Analysis

<div align="center">

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Python](https://img.shields.io/badge/Python-3.11+-green.svg)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688.svg)
![React](https://img.shields.io/badge/React-18-61DAFB.svg)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED.svg)
![Status](https://img.shields.io/badge/status-Module%200%20Complete-orange.svg)

**A multimodal medical AI decision-support system for chest X-ray analysis.**

> ⚠️ **Medical Disclaimer**: This software is an academic research prototype and decision-support system. It is **not** intended to replace a qualified radiologist or physician. AI predictions **must** be reviewed by a qualified medical professional before any clinical decision is made.

</div>

---

## 1. Project Overview

The **AI Diagnostic Co-Pilot for Lung Scan Analysis** is a multimodal medical AI system designed to assist radiologists and clinicians by:

- Analyzing chest X-ray images to detect seven lung conditions
- Generating explainable predictions using Grad-CAM heatmaps
- Combining image findings with patient history to produce structured diagnostic reports
- Supporting doctor follow-up questions through Visual Question Answering (VQA)
- Providing a React-based interactive doctor dashboard

---

## 2. Problem Statement

Chest X-ray interpretation requires significant expertise and is time-intensive. Radiologists face increasing workload pressures globally, leading to potential delays in diagnosis. This system aims to serve as an AI-powered second opinion tool that:

- Flags abnormalities for priority review
- Provides visual explanations of model reasoning
- Reduces diagnostic time while maintaining human oversight

---

## 3. Target Diseases

The system will classify the following seven conditions:

| # | Condition | Description |
|---|-----------|-------------|
| 1 | **Pneumonia** | Bacterial/viral lung inflammation |
| 2 | **Tuberculosis** | Mycobacterium tuberculosis infection |
| 3 | **COVID-19 / Viral Pneumonia** | Viral lung involvement |
| 4 | **Lung Cancer / Pulmonary Nodules** | Malignant or suspicious nodules |
| 5 | **Pleural Effusion** | Fluid accumulation around lungs |
| 6 | **Pneumothorax** | Collapsed lung |
| 7 | **COPD / Emphysema** | Chronic obstructive pulmonary disease |

---

## 4. Planned System Architecture

```
                        Browser
                           │
                           ↓
                  ┌─────────────────┐
                  │ React Frontend  │
                  │    Vite         │
                  └────────┬────────┘
                           │
                           │ HTTP/REST
                           ↓
                  ┌─────────────────┐
                  │ FastAPI Backend │
                  │                 │
                  │ API Layer       │
                  │ Service Layer   │
                  │ DB Layer        │
                  └────────┬────────┘
                           │
                           ↓
                  ┌─────────────────┐
                  │   PostgreSQL    │
                  │ Persistent DB   │
                  └─────────────────┘


         Future AI/ML Integration
                    │
                    ↓
         ┌──────────────────────┐
         │ PyTorch ML Pipeline  │
         │                      │
         │ Preprocessing        │
         │ CNN Classification   │
         │ Grad-CAM             │
         │ Multimodal AI        │
         │ VQA                  │
         └──────────────────────┘
```

---

## 5. Technology Stack

### Frontend
| Technology | Purpose |
|-----------|---------|
| React 18 | UI framework |
| Vite | Build tool & dev server |
| Tailwind CSS | Utility-first styling |
| React Router | Client-side routing |
| Axios | HTTP client |
| Lucide React | Icon library |

### Backend
| Technology | Purpose |
|-----------|---------|
| Node.js (v20+) | Backend JavaScript runtime |
| Express.js | REST API framework |
| Mongoose | ODM for MongoDB |
| MongoDB 7.0 | Primary document database |
| MongoDB GridFS | Persistent medical X-ray and report storage |
| JWT & bcryptjs | Authentication & secure password hashing |

### AI/ML (Planned)
| Technology | Purpose |
|-----------|---------|
| PyTorch | Deep learning framework |
| Torchvision | Image models |
| OpenCV | Image processing |
| Pillow | Image I/O |
| Albumentations | Data augmentation |
| Grad-CAM | Explainability |
| NumPy / Pandas | Numerical processing |
| Scikit-learn | Evaluation metrics |

### DevOps
| Technology | Purpose |
|-----------|---------|
| Docker | Containerization |
| Docker Compose | Multi-service orchestration |

---

## 6. Project Structure

```
lung-diagnostic-copilot/
├── frontend/               # React + Vite frontend
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── pages/         # Route-level page components
│   │   ├── services/      # API service layer (Axios)
│   │   ├── hooks/         # Custom React hooks
│   │   ├── context/       # React context providers
│   │   └── utils/         # Helper utilities
│   └── Dockerfile
│
├── backend/               # FastAPI backend
│   ├── app/
│   │   ├── api/routes/   # API route handlers
│   │   ├── core/         # Config, DB, security
│   │   ├── models/       # SQLAlchemy DB models
│   │   ├── schemas/      # Pydantic schemas
│   │   └── services/     # Business logic layer
│   └── Dockerfile
│
├── ml/                    # ML pipeline (future modules)
│   ├── datasets/
│   ├── preprocessing/
│   ├── models/
│   ├── training/
│   ├── evaluation/
│   ├── explainability/   # Grad-CAM
│   └── inference/
│
├── data/                  # Data directories (not committed)
├── models/                # Model weights (not committed)
├── notebooks/             # Jupyter experiments
├── scripts/               # Utility scripts
├── docs/                  # Documentation
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 7. Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Docker Engine + Docker Compose)
- Git

For local development without Docker:
- Node.js 20+
- Python 3.11+
- PostgreSQL 16+

---

## 8. Environment Configuration

```bash
# Copy the example environment file
cp .env.example .env

# Edit .env with your actual values
nano .env  # or use any editor
```

Key variables to configure:

| Variable | Description | Default |
|----------|-------------|---------|
| `POSTGRES_PASSWORD` | Database password | `change_me` |
| `SECRET_KEY` | JWT signing secret | `replace_with_random` |
| `VITE_API_BASE_URL` | Frontend → Backend URL | `http://localhost:8000/api` |

---

## 9. Running with Docker

### Build all services
```bash
docker compose build
```

### Start all services
```bash
docker compose up
```

### Start in background
```bash
docker compose up -d
```

### Stop all services
```bash
docker compose down
```

### Stop and remove database volume
```bash
docker compose down -v
```

### View all logs
```bash
docker compose logs -f
```

### Backend logs only
```bash
docker compose logs -f backend
```

### Frontend logs only
```bash
docker compose logs -f frontend
```

---

## 10. Running Without Docker

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # configure DATABASE_URL to local postgres
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

---

## 11. API Endpoints

After startup, the following endpoints are available:

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/` | Service info |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/v1/auth/*` | Auth (planned) |
| `GET` | `/api/v1/patients/*` | Patient CRUD (planned) |
| `POST` | `/api/v1/scans/*` | Scan upload & retrieval (planned) |
| `GET` | `/api/v1/predictions/*` | AI predictions (planned) |
| `GET` | `/api/v1/reports/*` | Report generation (planned) |
| `POST` | `/api/v1/vqa/*` | Visual Q&A (planned) |

**Interactive API Docs:** http://localhost:8000/docs  
**ReDoc:** http://localhost:8000/redoc

---

## 12. Development Roadmap

| Module | Description | Status |
|--------|-------------|--------|
| **Stage 0 & 1** | MERN architecture, Docker Compose, MongoDB 7.0 & GridFS | ✅ Complete |
| **Stage 2** | Authentication, Users, Roles & Protected Routes | ✅ Complete |
| **Module 2** | Dataset pipeline, preprocessing, augmentation | 🔜 Planned |
| **Module 3** | CNN training (DenseNet121/ResNet), evaluation | 🔜 Planned |
| **Module 4** | Grad-CAM explainability integration | 🔜 Planned |
| **Module 5** | Multimodal AI, report generation | 🔜 Planned |
| **Module 6** | VQA system | 🔜 Planned |
| **Module 7** | Production deployment, monitoring | 🔜 Planned |

---

## 13. ML Pipeline

The ML pipeline will be implemented in `ml/` with the following components:

```
ml/
├── preprocessing/     → Image normalization, resizing, augmentation
├── models/           → DenseNet121, ResNet architectures
├── training/         → Training loops, checkpointing
├── evaluation/       → AUC-ROC, confusion matrix, per-class metrics
├── explainability/   → Grad-CAM heatmap generation
└── inference/        → Production model serving
```

---

## 14. Future Modules

- **Multimodal Fusion**: Combine image embeddings with structured patient history
- **LLM Report Generation**: Auto-generate diagnostic reports from predictions
- **VQA**: Allow doctors to ask natural language questions about scans
- **DICOM Support**: Native DICOM file handling
- **Multi-GPU Training**: Distributed model training

---

## 15. Medical Safety Disclaimer

> ⚠️ **IMPORTANT**: This software is an **academic research prototype** and **decision-support system**. It is **not** intended to replace a qualified radiologist or physician. **AI predictions must be reviewed by a qualified medical professional before any clinical decision is made.**
>
> This system has **not** been validated for clinical use and is **not** a certified medical device under any regulatory framework (FDA, CE, etc.).

---

## 16. License

MIT License — see [LICENSE](LICENSE) for full details.

---

## Git Workflow

```bash
# Create a feature branch
git checkout -b feature/module-1-database

# Stage and commit
git add .
git commit -m "feat(module-1): add SQLAlchemy models"

# Push branch
git push origin feature/module-1-database

# Create PR → merge to main
```

Commit message convention: `type(scope): description`  
Types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`
