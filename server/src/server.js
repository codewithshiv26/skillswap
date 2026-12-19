const http = require('node:http');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { startAutoResolveJob } = require('./utils/autoResolve');
const { initSockets } = require('./sockets');
const app = require('./app');

async function start() {
  await connectDB();

  const httpServer = http.createServer(app);
  const io = initSockets(httpServer);
  app.set('io', io);

  httpServer.listen(env.PORT, () => {
    console.log(`SkillSwap API listening on port ${env.PORT}`);
  });
  const stopAutoResolve = startAutoResolveJob();

  const shutdown = (signal) => {
    console.log(`${signal} received; shutting down`);
    stopAutoResolve();
    io.close();
    httpServer.close(async () => {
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
