import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import config from './config/index.js';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import patientRouter from './routes/patients.js';
import scanRouter from './routes/scans.js';
import examinationRequestRouter from './routes/examinationRequests.js';
import notificationRouter from './routes/notifications.js';
import adminRouter from './routes/admin.js';
import reportRouter from './routes/reports.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

// Enable CORS for frontend clients
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, docker healthcheck)
      if (!origin) return callback(null, true);
      if (
        config.corsOrigins.includes(origin) ||
        config.env === 'development' ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:')
      ) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

// Body parsers
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Logging in non-test environments
if (config.env !== 'test') {
  app.use(morgan('dev'));
}

// Service info root endpoint
app.get('/', (req, res) => {
  res.json({
    service: config.appName,
    version: config.appVersion,
    environment: config.env,
    health: '/api/health',
  });
});

// Health check endpoints
app.use('/api/health', healthRouter);
app.use('/health', healthRouter);

// Authentication & User management
app.use('/api/v1/auth', authRouter);

// Patient management
app.use('/api/v1/patients', patientRouter);

// Scan management & GridFS
app.use('/api/v1/scans', scanRouter);

// Examination request workflow
app.use('/api/v1/examination-requests', examinationRequestRouter);

// Notifications
app.use('/api/v1/notifications', notificationRouter);

// Admin management
app.use('/api/v1/admin', adminRouter);

// Reports
app.use('/api/v1/reports', reportRouter);

// AI/ML placeholders — honest not_configured responses
app.all(['/api/v1/predictions', '/api/v1/predictions/*'], (req, res) => {
  res.status(200).json({
    status: 'not_configured',
    message: 'ML prediction provider not configured. Connect a Python service to enable this.',
  });
});

app.all(['/api/v1/vqa', '/api/v1/vqa/*'], (req, res) => {
  res.status(200).json({
    status: 'not_configured',
    message: 'Medical VQA provider not configured. Connect a Python service to enable this.',
  });
});

// 404 handler
app.use(notFound);

// Central error handler
app.use(errorHandler);

export default app;
