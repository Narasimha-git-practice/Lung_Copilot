import mongoose from 'mongoose';
import config from './index.js';

let gridFSBucket = null;

/**
 * Connect to MongoDB and initialize GridFS Bucket.
 */
export async function connectDB() {
  try {
    // If already connected (e.g., another test file already connected), reuse
    if (mongoose.connection.readyState === 1) {
      if (!gridFSBucket) {
        gridFSBucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
          bucketName: 'xrays',
        });
      }
      return mongoose.connection;
    }

    const conn = await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });

    const db = mongoose.connection.db;
    gridFSBucket = new mongoose.mongo.GridFSBucket(db, {
      bucketName: 'xrays',
    });

    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    console.log(`GridFS initialized: bucketName="xrays"`);

    return conn;
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    // In dev / initial setup, do not crash immediately so health checks can report disconnected status
    if (config.env === 'production') {
      process.exit(1);
    }
    return null;
  }
}

/**
 * Returns the initialized GridFSBucket instance.
 */
export function getGridFSBucket() {
  if (!gridFSBucket && mongoose.connection.readyState === 1) {
    gridFSBucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
      bucketName: 'xrays',
    });
  }
  return gridFSBucket;
}

/**
 * Returns connection health status.
 */
export function getDbStatus() {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}

/**
 * Returns GridFS readiness status.
 */
export function getGridFSStatus() {
  return getGridFSBucket() ? 'ready' : 'unavailable';
}

/**
 * Disconnect database (used in testing or graceful shutdown).
 */
export async function closeDB() {
  await mongoose.disconnect();
}
