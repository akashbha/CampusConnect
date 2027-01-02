import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import { db } from './server/src/db/store';
import { checkDatabaseHealth, closeDatabase } from './server/src/db/sqlite';
import { setupSockets } from './server/src/sockets/socketHandler';
import { createApiRouter } from './server/src/routes/api';
import { startAnnouncementScheduler } from './server/src/services/announcementService';

function getAllowedOrigins(): string[] {
  const configured = [
    process.env.CORS_ORIGINS,
    process.env.APP_URL,
    process.env.FRONTEND_URL,
    process.env.RENDER_EXTERNAL_URL,
  ]
    .filter(Boolean)
    .flatMap((v) => String(v).split(','))
    .map((v) => v.trim().replace(/\/+$/, ''))
    .filter((v) => /^https?:\/\//i.test(v));

  if (process.env.NODE_ENV !== 'production') {
    const port = process.env.PORT || '3000';
    return Array.from(
      new Set([
        ...configured,
        `http://localhost:${port}`,
        `http://127.0.0.1:${port}`,
        'http://localhost:5173',
        'http://127.0.0.1:5173',
      ])
    );
  }
  return Array.from(new Set(configured));
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const isProd = process.env.NODE_ENV === 'production';
  const allowedOrigins = getAllowedOrigins();

  // Validate critical production environment configuration at boot
  if (isProd) {
    if (process.env.APP_URL && !process.env.APP_URL.startsWith('https://')) {
      console.warn('⚠️  APP_URL is not HTTPS. Verification/reset links require HTTPS in production.');
    }
    if (!allowedOrigins.length) {
      console.warn('⚠️  No CORS_ORIGINS / APP_URL configured; only same-origin browser requests are allowed.');
    }
    const trustProxy = process.env.TRUST_PROXY;
    app.set('trust proxy', trustProxy === undefined ? 1 : trustProxy === 'false' ? false : Number(trustProxy) || 1);
  }

  const isOriginAllowed = (origin: string | undefined, hostHeader?: string): boolean => {
    if (!origin) return true;
    const normalized = origin.replace(/\/+$/, '');
    if (allowedOrigins.includes(normalized)) return true;
    if (hostHeader) {
      try {
        if (new URL(normalized).host.toLowerCase() === hostHeader.toLowerCase()) {
          return true;
        }
      } catch {
        return false;
      }
    }
    return false;
  };

  // Security headers and parsing middlewares
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });
  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      const allowed = isOriginAllowed(origin, req.headers.host);
      callback(null, { origin: allowed, credentials: true });
    })
  );
  app.use(cookieParser());
  // Allow larger payloads only for base64 upload endpoints
  app.use('/api/announcements/upload-attachment', express.json({ limit: '15mb' }));
  app.use('/api/upload', express.json({ limit: '15mb' }));
  app.use(express.json({ limit: '3mb' }));
  app.use(express.urlencoded({ extended: true, limit: '3mb' }));

  // Initialize Socket.io
  const io = new SocketIOServer(server, {
    cors: {
      origin: (origin, callback) => callback(null, isOriginAllowed(origin)),
      methods: ['GET', 'POST', 'PATCH'],
      credentials: true,
    },
    allowRequest: (req, callback) => {
      callback(null, isOriginAllowed(req.headers.origin, req.headers.host));
    },
    maxHttpBufferSize: 3e6, // 3MB
  });

  const socketManager = setupSockets(io);
  startAnnouncementScheduler(socketManager);

  // Health and Readiness Check Endpoints (Section 33)
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'campus-connect-api',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  app.get('/api/health/ready', (_req, res) => {
    const dbHealth = checkDatabaseHealth();
    if (db.isReady && dbHealth.ok) {
      return res.json({
        status: 'ready',
        database: 'connected',
        schemaVersion: dbHealth.userVersion,
        revision: dbHealth.revision,
        sockets: 'active',
        timestamp: new Date().toISOString(),
      });
    }
    return res.status(503).json({
      status: 'not_ready',
      database: dbHealth.ok ? 'initializing' : 'unavailable',
      timestamp: new Date().toISOString(),
    });
  });

  // REST API Routes
  app.use('/api', createApiRouter(socketManager));
  // Unmatched API routes must never fall through to the SPA's index.html.
  app.use('/api', (_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'API endpoint not found.' },
    });
  });


  // Global Error Handler (mask internal error details on 500s in production)
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = Number(err?.status || err?.statusCode) || 500;
    const isClientError = status >= 400 && status < 500;
    if (!isClientError) {
      console.error('Server Uncaught Error:', isProd ? err?.message || err : err);
    }
    res.status(status).json({
      success: false,
      error: {
        code: err?.code || (isClientError ? 'BAD_REQUEST' : 'INTERNAL_SERVER_ERROR'),
        message:
          isProd && !isClientError
            ? 'An unexpected error occurred on the server.'
            : err?.message || 'An unexpected error occurred on the server.',
      },
    });
  });

  // Vite middleware in dev / Static files in production
  if (process.env.NODE_ENV !== 'production') {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : undefined,
        ws: disableHmr ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Server bundles are built into dist-server/ and are never served publicly.
    // Reject the previous bundle paths explicitly instead of returning the SPA.
    app.get(['/server.cjs', '/server.cjs.map'], (_req, res) => {
      res.sendStatus(404);
    });
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Campus Connect Server running on http://0.0.0.0:${PORT}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n${signal} received. Shutting down gracefully...`);
    io.close(() => {
      server.close(() => {
        closeDatabase();
        process.exit(0);
      });
    });
    setTimeout(() => {
      closeDatabase();
      process.exit(1);
    }, 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
