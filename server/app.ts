import express from 'express';
import { StateStore } from './database/stateStore';
import { WaslService } from './services/waslService';
import { apiRouter } from './routes/api';
import { apiKeyGuard } from './middleware/auth';
import { errorHandler, notFound } from './middleware/errors';

export interface AppOptions {
  dbPath?: string;
  apiKey?: string;
}

/** Express app factory (used by the server entry point and the integration tests). */
export function createApp(opts: AppOptions = {}) {
  const store = new StateStore(opts.dbPath ?? ':memory:');
  const service = new WaslService(store);
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.on('finish', () => store.log(req.method, req.path, res.statusCode));
    next();
  });
  app.use('/api', apiKeyGuard(opts.apiKey), apiRouter(service));
  app.use('/api', notFound);
  app.use(errorHandler);
  return { app, store, service };
}
