import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from .env located at repo root or backend root
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config(); // fallback to current working directory

/**
 * Normalizes MongoDB connection strings (e.g. handling unencoded special characters in passwords
 * and ensuring database name is specified).
 */
function normalizeMongoUri(uri) {
  if (!uri) return 'mongodb://127.0.0.1:27017/lung_copilot';

  let cleaned = uri.trim();

  // If password contains an unencoded '@' (e.g. mongodb+srv://user:pass@123@cluster0...)
  const match = cleaned.match(/^(mongodb(?:\+srv)?:\/\/)([^:]+):(.+)@([^@]+)$/);
  if (match) {
    const [, scheme, user, pass, hostAndQuery] = match;
    if (pass.includes('@') && !pass.includes('%40')) {
      cleaned = `${scheme}${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${hostAndQuery}`;
    }
  }

  // Ensure default database name is lung_copilot if root slash or query is given without db
  if (cleaned.includes('.mongodb.net/?')) {
    cleaned = cleaned.replace('.mongodb.net/?', '.mongodb.net/lung_copilot?');
  } else if (cleaned.endsWith('.mongodb.net/')) {
    cleaned = `${cleaned}lung_copilot`;
  } else if (cleaned.endsWith('.mongodb.net')) {
    cleaned = `${cleaned}/lung_copilot`;
  }

  // Fallback for local tests if Docker hostname 'mongo' is passed on the host
  if (!process.env.IS_DOCKER && cleaned.includes('@mongo:')) {
    cleaned = 'mongodb://127.0.0.1:27017/lung_copilot';
  } else if (!process.env.IS_DOCKER && cleaned.includes('//mongo:')) {
    cleaned = cleaned.replace('//mongo:', '//127.0.0.1:');
  }

  return cleaned;
}

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.BACKEND_PORT || process.env.PORT || '8000', 10),
  appName: process.env.APP_NAME || 'AI Diagnostic Co-Pilot for Lung Scan Analysis',
  appVersion: process.env.APP_VERSION || '0.1.0',
  mongoUri: normalizeMongoUri(process.env.MONGODB_URI),
  jwtSecret: process.env.JWT_SECRET || 'dev_secret_key_change_in_production',
  jwtExpiresIn: process.env.ACCESS_TOKEN_EXPIRE_MINUTES ? `${process.env.ACCESS_TOKEN_EXPIRE_MINUTES}m` : '60m',
  corsOrigins: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://frontend:5173',
    ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : [])
  ],
  aiServices: {
    densenetUrl: process.env.DENSENET_SERVICE_URL || process.env.ML_PREDICTION_URL || '',
    gradcamUrl: process.env.GRADCAM_SERVICE_URL || '',
    vqaUrl: process.env.VQA_SERVICE_URL || '',
    timeoutMs: parseInt(process.env.AI_SERVICE_TIMEOUT_MS || '15000', 10),
    retries: parseInt(process.env.AI_SERVICE_RETRIES || '1', 10),
  },
  isDemoAuthEnabled: process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEMO_SEED === 'true',
};

export default config;
