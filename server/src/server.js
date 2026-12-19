const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { startAutoResolveJob } = require('./utils/autoResolve');
const app = require('./app');

async function start() {
  await connectDB();

  const server = app.listen(env.PORT, () => {
    console.log(`SkillSwap API listening on port ${env.PORT}`);
  });
  const stopAutoResolve = startAutoResolveJob();

  const shutdown = (signal) => {
    console.log(`${signal} received; shutting down`);
    stopAutoResolve();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error('Failed to start SkillSwap API', error);
  process.exit(1);
});
