/**
 * 财神AI玩偶 - Backend API Server
 * Port: 3000
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from /public (uploads, health-check, etc.)
app.use(express.static(require('path').join(__dirname, 'public')));

// Database Connection Pool
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  charset: 'utf8mb4_unicode_ci',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Make pool available globally
global.db = pool;

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Caishen API Server running' });
});

// Import Routes
const authRoutes = require('./routes/auth');
const fortuneRoutes = require('./routes/fortune');
const chatRoutes = require('./routes/chat');
const diaryRoutes = require('./routes/diary');
const shopRoutes = require('./routes/shop');
const taskRoutes = require('./routes/task');
const emotionRoutes = require('./routes/emotion');
const characterRoutes = require('./routes/character');
const relationshipRoutes = require('./routes/relationship');
const hardwareRoutes = require('./routes/hardware');
const actionRoutes = require('./routes/actions');
const memoryRoutes = require('./routes/memory');
const formRoutes = require('./routes/form');
const llmRoutes = require('./routes/llm');
const adminRoutes = require('./routes/admin');
const inventoryRoutes = require('./routes/inventory');
const fortuneTypesRoutes = require('./routes/fortune_types');
const fortuneAssetsRoutes = require('./routes/fortune_assets');
const growthRoutes = require('./routes/growth');

// Use Routes
app.use('/api/auth', authRoutes);
app.use('/api/fortune', fortuneRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/diary', diaryRoutes);
app.use('/api/shop', shopRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/emotion', emotionRoutes);
app.use('/api/character', characterRoutes);
app.use('/api/relationship', relationshipRoutes);
app.use('/api/hardware', hardwareRoutes);
app.use('/api/actions', actionRoutes);
app.use('/api/memory', memoryRoutes);
app.use('/api/form', formRoutes);
app.use('/api/llm', llmRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/fortune-types', fortuneTypesRoutes);
app.use('/api/fortune-assets', fortuneAssetsRoutes);
app.use('/api/growth', growthRoutes);

// Error Handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// Start Server
app.listen(PORT, () => {
  console.log(`
========================================
  财神AI玩偶 Backend Server
  Port: ${PORT}
  Status: Running
========================================
  `);
});

module.exports = app;