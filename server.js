const app = require('./app');
const config = require('./config/env');
const db = require('./config/db');

async function startServer() {
  try {
    console.log('[Server] Initializing database...');
    if (config.env === 'production') {
  for (const key of ['JWT_SECRET', 'COOKIE_SECRET']) {
    if (!process.env[key] || process.env[key].length < 32) {
      throw new Error(
        `${key} must be at least 32 characters in production`
      );
    }
  }
}
    await db.initDb();
    
    const server = app.listen(config.port, () => {
      console.log('====================================================');
      console.log(`🐾 PetCare Platform running on: http://localhost:${config.port}`);
      console.log(`📂 Client Frontend served from: /public`);
      console.log(`🛡️  REST API Base URL:          http://localhost:${config.port}/api/v1`);
      console.log(`💳 Payment Gateway Mode:       ${config.payment.provider}`);
      console.log(`💾 Database Client:            ${db.getActiveClient()}`);
      console.log('====================================================');
    });

    // Graceful shutdown handling
    const shutdown = async (signal) => {
      console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await db.close();
        console.log('[Server] Connections closed. Exit complete.');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

  } catch (err) {
    console.error('[Server] Critical failure during startup:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
