import express from 'express';
import session from 'express-session';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase } from './database/db.js';
import chatRouter from './routes/chat.js';
import adminRouter from './routes/admin.js';
import publicRouter from './routes/public.js';
import voiceRouter from './routes/voice.js';
import livekitRouter from './routes/livekit.js';

dotenv.config();

// Initialize database
await initDatabase();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Session middleware
app.use(session({
  secret: process.env.SESSION_SECRET || 'restaurant-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Routes
app.use('/', publicRouter);
app.use('/api/chat', chatRouter);
app.use('/api/voice', voiceRouter);
app.use('/api/livekit', livekitRouter);
app.use('/admin', adminRouter);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
  res.status(404).render('404');
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`💬 Chat UI: http://localhost:${PORT}`);
  console.log(`🎤 Voice Test (File Upload): http://localhost:${PORT}/voice-test`);
  console.log(`📞 LiveKit Voice (Real-time): http://localhost:${PORT}/livekit-voice`);
  console.log(`🔐 Admin Dashboard: http://localhost:${PORT}/admin`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`\n⚠️  Make sure LiveKit server is running: docker-compose up -d`);
});
