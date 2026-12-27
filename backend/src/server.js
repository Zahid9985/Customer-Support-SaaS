const http = require('http');
const { Server } = require('socket.io');
const env = require('./config/env');
const prisma = require('./config/prisma');
const app = require('./app');

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: env.widgetAllowedOrigins,
    credentials: true,
  },
});

io.on('connection', (socket) => {
  socket.on('disconnect', () => {
    // Socket cleanup handled per room/session
  });
});

app.set('io', io);

async function startServer() {
  try {
    await prisma.$connect();
    console.log('Connected to PostgreSQL');

    server.listen(env.port, () => {
      console.log(`IntelliSupport AI backend listening on port ${env.port} (${env.nodeEnv})`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
