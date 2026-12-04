import './prestart';
import express from 'express';
import cors from 'cors';
import cloneRoutes from './routes/clone';
import chatRoutes from './routes/chat';
import fileRoutes from './routes/file';
import readmeRoutes from './routes/readme';
import actRoutes from './routes/act';
import riskRadarRoutes from './routes/riskRadar';
import pulseRoutes from './routes/pulse';
import userRoutes from './routes/user';
import { requireAuth } from './middleware/auth';

const app = express();
const port = parseInt(process.env.PORT || '3001', 10);

// --- CORS ---
// Allow requests from the Vercel frontend and localhost in development.
const allowedOrigins = [
  'http://localhost:3000',
  process.env.FRONTEND_URL, // e.g. https://repomind.vercel.app
].filter(Boolean) as string[];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (curl, Render health checks, etc.)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error(`CORS: Origin ${origin} not allowed`));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

app.use(express.json({ limit: '50mb' }));

// --- Health Check (required by Render) ---
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok',
    port: process.env.PORT || 3001,
    timestamp: new Date().toISOString(),
    message: 'RepoMind backend is running'
  });
});

// --- Routes ---
app.use('/api/user', userRoutes);
app.use('/api/clone', requireAuth, cloneRoutes);
app.use('/api/chat', requireAuth, chatRoutes);
app.use('/api/file', requireAuth, fileRoutes);
app.use('/api/generate-readme', requireAuth, readmeRoutes);
app.use('/api/act', requireAuth, actRoutes);
app.use('/api/risk-radar', requireAuth, riskRadarRoutes);
app.use('/api/pulse', requireAuth, pulseRoutes);

// Catch 404s
app.use((req: express.Request, res: express.Response) => {
  res.status(404).json({ 
    error: 'Route not found',
    path: req.path 
  });
});

// Global error handler — must have 4 params
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ 
    error: err.message || 'Internal server error',
    stack: process.env.NODE_ENV === 'development' 
      ? err.stack 
      : undefined
  });
});

// --- Start ---
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`✅ RepoMind backend running on port ${port}`);
  console.log(`   Environment : ${process.env.NODE_ENV || 'development'}`);
  console.log(`   CORS origins: ${allowedOrigins.join(', ')}`);
});

server.timeout = 300000; // 5 minutes
server.keepAliveTimeout = 300000;
