import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import express from 'express';
import type { AppConfig } from '../shared/types.js';
import { appRoot, config, uploadsDir } from './config.js';
import { initDatabase } from './db.js';
import { apiNotFound, errorHandler } from './http.js';
import { createPaymentsApp } from './payments.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { cartRouter } from './routes/cart.js';
import { catalogueRouter } from './routes/catalogue.js';
import { ordersRouter } from './routes/orders.js';
import { testControlsRouter } from './routes/test-controls.js';
import { sessionMiddleware, sweepExpiredSessions } from './sessions.js';
import { attachOrderSocket } from './ws.js';

const isDev = process.argv.includes('--dev');

initDatabase();

const app = express();
app.disable('x-powered-by');

// ---------- API ----------

const api = express.Router();
api.use(express.json({ limit: '100kb' }));
api.use(sessionMiddleware);
// API answers depend on the session, so nothing in between may cache them.
api.use((_req, res, next) => {
  res.setHeader('cache-control', 'no-store');
  next();
});

api.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

api.get('/config', (req, res) => {
  // The payment frame lives on the same host as the app, on the payments port.
  const paymentsOrigin = config.paymentsOrigin ?? `${req.protocol}://${req.hostname}:${config.paymentsPort}`;
  const body: AppConfig = {
    paymentsOrigin,
    sessionTtlMinutes: config.sessionTtlMinutes,
    testMode: config.testMode,
  };
  res.json(body);
});

api.use(catalogueRouter);
api.use(cartRouter);
api.use(authRouter);
api.use(ordersRouter);
api.use(adminRouter);
if (config.testMode) api.use('/test', testControlsRouter);
api.use(apiNotFound);
api.use(errorHandler);

app.use('/api', api);
app.use('/uploads', express.static(uploadsDir, { fallthrough: false, maxAge: '1h' }));

// ---------- Front end ----------

const server = createServer(app);

if (isDev) {
  // In development the front end is compiled on request, with hot reload.
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    root: appRoot,
    appType: 'spa',
    server: { middlewareMode: true, hmr: { server } },
  });
  app.use(vite.middlewares);
} else {
  const clientDir = path.join(appRoot, 'dist', 'client');
  if (!existsSync(path.join(clientDir, 'index.html'))) {
    console.error('The front end has not been built. Run "npm run build" first, or use "npm run dev".');
    process.exit(1);
  }
  app.use(express.static(clientDir, { index: false }));
  // Every other path is a page of the single-page app.
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    res.sendFile(path.join(clientDir, 'index.html'));
  });
}

app.use(errorHandler);

attachOrderSocket(server);

// ---------- Start ----------

const paymentsServer = createServer(createPaymentsApp());

setInterval(sweepExpiredSessions, 5 * 60_000).unref();

function listen(target: ReturnType<typeof createServer>, port: number, label: string): Promise<void> {
  return new Promise((resolve, reject) => {
    target.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') {
        reject(new Error(`Port ${port} is already in use (${label}). Stop the other process or change the port.`));
      } else {
        reject(error);
      }
    });
    target.listen(port, () => resolve());
  });
}

try {
  await listen(paymentsServer, config.paymentsPort, 'PAYMENTS_PORT');
  await listen(server, config.port, 'PORT');
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

console.log(`Fernhill Outfitters is running at http://localhost:${config.port}`);
console.log(`Payment frame origin:             http://localhost:${config.paymentsPort}`);
console.log(`Database file:                    ${config.databaseFile}`);
if (config.testMode) {
  console.warn('WARNING: test mode is on. Test controls are available at /api/test. Never expose this server publicly.');
}

function shutDown(): void {
  server.close();
  paymentsServer.close();
  process.exit(0);
}
process.on('SIGINT', shutDown);
process.on('SIGTERM', shutDown);
