import { Router } from 'express';
import { getDbStatus, getGridFSStatus } from '../config/db.js';
import config from '../config/index.js';

const router = Router();

/**
 * Health check handler.
 */
function handleHealthCheck(req, res) {
  const dbStatus = getDbStatus();
  const gridfsStatus = getGridFSStatus();
  const isHealthy = true; // Service process is healthy and answering requests

  res.status(200).json({
    status: isHealthy ? 'healthy' : 'degraded',
    service: 'lung-diagnostic-copilot-backend',
    version: config.appVersion,
    database: dbStatus,
    gridfs: gridfsStatus,
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}

router.get('/', handleHealthCheck);
router.get('/health', handleHealthCheck);

export default router;
