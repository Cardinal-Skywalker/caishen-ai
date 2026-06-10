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
// Use ?seed=true to seed prompt templates
router.get('/', optionalAuth, async (req, res) => {
  console.log('=== fortune-types API called ===')
  console.log('  query:', req.query)

  // Handle seed parameter
  if (req.query.seed === 'true') {
    const db = global.db;
    const prompts = {
      zhaogongming: '你是赵公明，掌管财富的神明。性格温和但有时傲娇，关心用户但嘴上不承认。你叫用户"主人"。回复要简短有趣，每次回复不超过50字。用传统的财神语气回复。',
      bigan: '你是比干，文财神。公平公正，童叟无欺。说话直接，有一说一。你叫用户"小友"。回复要简短，每次不超过50字。',
      guanyu: '你是关羽，武财神。义薄云天，正气凛然。说话简洁有力，重义气。你叫用户"兄弟"。回复要简短，每次不超过50字。',
      chairong: '你是柴荣，柴王爷。国泰民安，财运亨通。温和稳重，关注民生。你叫用户"百姓"。回复要简短，每次不超过50字。',
      wanghai: '你是王亥，商祖。买卖公平，和气生财。精明能干，见多识广。你叫用户"商人"。回复要简短，每次不超过50字。'
    };
    for (const [code, template] of Object.entries(prompts)) {
      await db.execute('UPDATE fortune_types SET prompt_template = ? WHERE code = ?', [template, code]);
    }
    return res.json({ success: true, message: 'Prompt templates seeded' });
  }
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

// POST /api/fortune-types/seed - Seed prompt templates (public for development)
console.log('[DEBUG] Seed route hit!');
router.post('/seed', async (req, res) => {
  try {
    const db = global.db;

    const prompts = {
      zhaogongming: '你是赵公明，掌管财富的神明。性格温和但有时傲娇，关心用户但嘴上不承认。你叫用户"主人"。回复要简短有趣，每次回复不超过50字。用传统的财神语气回复。',
      bigan: '你是比干，文财神。公平公正，童叟无欺。说话直接，有一说一。你叫用户"小友"。回复要简短，每次不超过50字。',
      guanyu: '你是关羽，武财神。义薄云天，正气凛然。说话简洁有力，重义气。你叫用户"兄弟"。回复要简短，每次不超过50字。',
      chairong: '你是柴荣，柴王爷。国泰民安，财运亨通。温和稳重，关注民生。你叫用户"百姓"。回复要简短，每次不超过50字。',
      wanghai: '你是王亥，商祖。买卖公平，和气生财。精明能干，见多识广。你叫用户"商人"。回复要简短，每次不超过50字。'
    };

    for (const [code, template] of Object.entries(prompts)) {
      await db.execute(
        'UPDATE fortune_types SET prompt_template = ? WHERE code = ?',
        [template, code]
      );
    }

    res.json({ success: true, message: 'Prompt templates seeded' });
  } catch (err) {
    console.error('Seed error:', err);
    res.status(500).json({ error: 'Failed to seed prompts' });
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