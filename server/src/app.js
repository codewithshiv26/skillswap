const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const env = require('./config/env');
const ApiError = require('./utils/ApiError');
const { apiLimiter } = require('./middleware/rateLimit');
const requireAjax = require('./middleware/requireAjax');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/error');
const routes = require('./routes');

const app = express();

app.disable('x-powered-by');

if (env.TRUST_PROXY > 0) {
  app.set('trust proxy', env.TRUST_PROXY);
}

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.clientUrls.includes(origin)) {
        return callback(null, true);
      }
      return callback(new ApiError(403, 'CORS_ORIGIN_DENIED', 'Origin is not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Requested-With'],
  }),
);
app.use(cookieParser());
app.use(express.json({ limit: '100kb' }));
app.use(mongoSanitize());
app.use('/api/v1', apiLimiter);
app.use('/api/v1', requireAjax);
app.use('/api/v1', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
