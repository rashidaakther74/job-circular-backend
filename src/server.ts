import { app } from './app';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/database';

const startServer = async () => {
  // Connect to Database
  await connectDatabase();

  const server = app.listen(env.PORT, () => {
    console.log(`=========================================`);
    console.log(`🚀 Bangladesh Job Circular Backend API`);
    console.log(`🌍 Environment: ${env.NODE_ENV}`);
    console.log(`📡 Server running on http://localhost:${env.PORT}`);
    console.log(`🏥 Health Check: http://localhost:${env.PORT}/health`);
    console.log(`📚 API Root: http://localhost:${env.PORT}/api/v1`);
    console.log(`=========================================`);
  });

  // Graceful shutdown handling
  const handleShutdown = async (signal: string) => {
    console.log(`\n🛑 Received ${signal}. Starting graceful shutdown...`);
    server.close(async () => {
      console.log('🔒 HTTP server closed');
      await disconnectDatabase();
      console.log('👋 Process terminated safely');
      process.exit(0);
    });

    // Force exit if shutdown takes too long (10s timeout)
    setTimeout(() => {
      console.error('⚠️ Forcing server shutdown after timeout');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));

  process.on('unhandledRejection', (reason: unknown) => {
    console.error('💥 Unhandled Rejection at Promise:', reason);
  });

  process.on('uncaughtException', (error: Error) => {
    console.error('💥 Uncaught Exception thrown:', error);
    process.exit(1);
  });
};

startServer().catch((error) => {
  console.error('❌ Server startup failed:', error);
  process.exit(1);
});
