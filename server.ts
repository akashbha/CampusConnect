import express from 'express';
import http from 'http';
import path from 'path';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import { db } from './server/src/db/store';
import { setupSockets } from './server/src/sockets/socketHandler';
import { createApiRouter } from './server/src/routes/api';
import { startAnnouncementScheduler } from './server/src/services/announcementService';

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  // Basic security and parsing middlewares
  app.use(cors({ origin: true, credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: '20mb' }));
  app.use(express.urlencoded({ extended: true, limit: '20mb' }));

  // Initialize Socket.io
  const io = new SocketIOServer(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PATCH'],
    },
    maxHttpBufferSize: 1e7, // 10MB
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

  app.get('/api/health/ready', (req, res) => {
    if (db.isReady) {
      return res.json({
        status: 'ready',
        database: 'connected',
        sockets: 'active',
        timestamp: new Date().toISOString(),
      });
    }
    return res.status(503).json({ status: 'not_ready', database: 'initializing' });
  });

  // REST API Routes
  app.use('/api', createApiRouter(socketManager));

  // Global Error Handler
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Server Uncaught Error:', err);
    res.status(err.status || 500).json({
      success: false,
      error: {
        code: err.code || 'INTERNAL_SERVER_ERROR',
        message: err.message || 'An unexpected error occurred on the server.',
      },
    });
  });

  // Vite middleware in dev / Static files in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Campus Connect Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
