const functions = require('firebase-functions');
const admin = require('firebase-admin');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const analyzeRoutes = require('./routes/analyze');
const rankRoutes = require('./routes/rank');
const { isAllowedOrigin } = require('./config');

if (!admin.apps.length) {
  admin.initializeApp();
}

function applyCommonMiddleware(targetApp) {
  targetApp.disable('x-powered-by');
  targetApp.set('trust proxy', true);
  targetApp.use(helmet({ contentSecurityPolicy: false }));
  targetApp.use(cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) return callback(null, true);
      return callback(new Error('Origin not allowed by CORS'));
    }
  }));
  targetApp.use(express.json({ limit: '1mb' }));
}

function applyErrorHandler(targetApp) {
  targetApp.use((err, req, res, next) => {
    console.error(err);
    res.status(err.status || 500).json({
      error: {
        message: err.message || 'Internal server error',
        code: err.code || 'internal_error',
        details: err.details
      }
    });
  });
}

const app = express();
applyCommonMiddleware(app);

app.get('/health', (req, res) => {
  res.json({ ok: true, service: 'smarthire-ai' });
});

app.use('/analyze', analyzeRoutes);
app.use('/rank', rankRoutes);
applyErrorHandler(app);

const analyzeApp = express();
applyCommonMiddleware(analyzeApp);
analyzeApp.use('/', analyzeRoutes);
applyErrorHandler(analyzeApp);

const rankApp = express();
applyCommonMiddleware(rankApp);
rankApp.use('/', rankRoutes);
applyErrorHandler(rankApp);

exports.api = functions.https.onRequest(app);
exports.analyze = functions.https.onRequest(analyzeApp);
exports.rank = functions.https.onRequest(rankApp);
