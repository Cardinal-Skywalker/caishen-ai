/**
 * Fortune Types API Routes
 * Endpoints for managing fortune types (财神类型)
 */

const express = require('express');
const router = express.Router();

// Middleware to verify token (optional for public endpoints)
const optionalAuth = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (token) {
      const jwt = require('jsonwebtoken');
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.userId = decoded.userId;
    }
    next();
  } catch (err) {
    // Continue without auth
    next();
  }
};

// GET /api/fortune-types - List all fortune types
// Use query param ?active=true to filter only active types
router.get('/', optionalAuth, async (req, res) => {
  console.log('=== fortune-types API called ===')
  console.log('  query:', req.query)
  try {
    const db = global.db;

    const { active } = req.query;
    let query = 'SELECT * FROM fortune_types';
    const params = [];

    // Filter by active status
    if (active !== undefined) {
      query += ' WHERE is_active = ?';
      params.push(active === 'true' ? 1 : 0);
    }

    query += ' ORDER BY sort_order ASC';

    const [fortuneTypes] = await db.execute(query, params);

    res.json({
      fortune_types: fortuneTypes.map(ft => ({
        id: ft.id,
        code: ft.code,
        name: ft.name,
        title: ft.title,
        description: ft.description,
        avatar_emoji: ft.avatar_emoji,
        catchphrase: ft.catchphrase,
        is_active: ft.is_active === 1,
        sort_order: ft.sort_order
      }))
    });
  } catch (err) {
    console.error('Fortune types list error:', err);
    res.status(500).json({ error: 'Failed to get fortune types' });
  }
});

// GET /api/fortune-types/:id - Get fortune type by ID
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const db = global.db;
    const { id } = req.params;

    // Check if requesting "active" - use a different query
    if (id === 'active') {
      const [fortuneTypes] = await db.execute(
        'SELECT * FROM fortune_types WHERE is_active = 1 ORDER BY sort_order ASC'
      );

      return res.json({
        fortune_types: fortuneTypes.map(ft => ({
          id: ft.id,
          code: ft.code,
          name: ft.name,
          title: ft.title,
          description: ft.description,
          avatar_emoji: ft.avatar_emoji,
          catchphrase: ft.catchphrase,
          sort_order: ft.sort_order
        }))
      });
    }

    // Parse id as integer
    const idInt = parseInt(id, 10);
    if (isNaN(idInt)) {
      return res.status(400).json({ error: 'Invalid ID format' });
    }

    const [fortuneTypes] = await db.execute(
      'SELECT * FROM fortune_types WHERE id = ?',
      [idInt]
    );

    if (fortuneTypes.length === 0) {
      return res.status(404).json({ error: 'Fortune type not found' });
    }

    const ft = fortuneTypes[0];
    res.json({
      fortune_type: {
        id: ft.id,
        code: ft.code,
        name: ft.name,
        title: ft.title,
        description: ft.description,
        avatar_emoji: ft.avatar_emoji,
        prompt_template: ft.prompt_template,
        personality: ft.personality,
        catchphrase: ft.catchphrase,
        is_active: ft.is_active === 1,
        sort_order: ft.sort_order
      }
    });
  } catch (err) {
    console.error('Fortune type get error:', err);
    res.status(500).json({ error: 'Failed to get fortune type' });
  }
});

// GET /api/fortune-types/code/:code - Get fortune type by code
router.get('/code/:code', optionalAuth, async (req, res) => {
  try {
    const db = global.db;
    const { code } = req.params;

    const [fortuneTypes] = await db.execute(
      'SELECT * FROM fortune_types WHERE code = ?',
      [code]
    );

    if (fortuneTypes.length === 0) {
      return res.status(404).json({ error: 'Fortune type not found' });
    }

    const ft = fortuneTypes[0];
    res.json({
      fortune_type: {
        id: ft.id,
        code: ft.code,
        name: ft.name,
        title: ft.title,
        description: ft.description,
        avatar_emoji: ft.avatar_emoji,
        prompt_template: ft.prompt_template,
        personality: ft.personality,
        catchphrase: ft.catchphrase,
        is_active: ft.is_active === 1,
        sort_order: ft.sort_order
      }
    });
  } catch (err) {
    console.error('Fortune type get by code error:', err);
    res.status(500).json({ error: 'Failed to get fortune type' });
  }
});

module.exports = router;