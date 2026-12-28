# Architecture Documentation

## Implemented Architecture (MERN + GridFS)

- **Frontend (`frontend/`)**: React 18, Vite 5, React Router 6, Tailwind CSS (pure JavaScript/JSX). Uses Axios with Bearer authentication and `responseType: 'blob'` for protected medical image rendering.
- **Backend (`backend/`)**: Node.js 20+, Express.js, Mongoose ODM. Enforces role-based and record-level access control across `admin`, `doctor`, and `patient` roles.
- **Database (`mongo`)**: MongoDB 7.0 with GridFS (`xrays` bucket) for original radiographs and future Grad-CAM overlays.

## Future Python AI Microservices (Separate HTTP Services)

The Express backend integrates with external Python services over configurable HTTP endpoints (`DENSENET_SERVICE_URL`, `GRADCAM_SERVICE_URL`, `VQA_SERVICE_URL` in `backend/src/services/aiClient.js`). Until configured, Express returns an honest `not_configured` status without generating synthetic diagnoses or heatmaps.
