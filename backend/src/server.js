import app from './app.js';
import config from './config/index.js';
import { connectDB, closeDB } from './config/db.js';
import { ensureDefaultUsers } from './controllers/authController.js';
import { ensureDefaultPatients } from './controllers/patientController.js';

async function startServer() {
  // Connect to MongoDB
  const conn = await connectDB();
  if (conn && config.isDemoAuthEnabled) {
    await ensureDefaultUsers();
    await ensureDefaultPatients();
  }

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`=================================================`);
    console.log(`🚀 ${config.appName} v${config.appVersion}`);
    console.log(`📦 Environment : ${config.env}`);
    console.log(`📡 Server running on http://0.0.0.0:${config.port}`);
    console.log(`🏥 Health check  : http://localhost:${config.port}/api/health`);
    console.log(`=================================================`);
  });

  // Graceful shutdown
  const handleShutdown = async (signal) => {
    console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await closeDB();
      console.log('MongoDB connection closed. Process exiting.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => handleShutdown('SIGINT'));
  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
}

startServer();
