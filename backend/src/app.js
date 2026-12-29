const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const prisma = require('./config/prisma');
const requestIdMiddleware = require('./middleware/requestId');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./modules/auth/auth.routes');
const organizationRoutes = require('./modules/organizations/organizations.routes');
const conversationRoutes = require('./modules/conversations/conversations.routes');
const knowledgeRoutes = require('./modules/knowledge/knowledge.routes');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.widgetAllowedOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(requestIdMiddleware);
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

// Health & readiness probe
app.get('/health', async (req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      service: 'intellisupport-ai-backend',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

// Versioned API base router
const apiV1 = express.Router();
apiV1.get('/', (req, res) => {
  res.json({
    name: 'IntelliSupport AI API',
    version: 'v1',
    status: 'ready',
  });
});

apiV1.use('/auth', authRoutes);
apiV1.use('/organizations', organizationRoutes);
apiV1.use('/conversations', conversationRoutes);
apiV1.use('/knowledge', knowledgeRoutes);

app.use('/api/v1', apiV1);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
