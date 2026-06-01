/**
 * Diary Routes - Day writings
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');

// Auth middleware
const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'No token' });
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Get diary list
router.get('/list', authenticate, async (req, res) => {
  try {
    const { type = 'all', page = 1, limit = 10 } = req.query;
    const db = global.db;
    
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    let whereClause = 'WHERE fortune_id = ?';
    const params = [fortunes[0].id];
    
    if (type !== 'all' && type !== undefined) {
      whereClause += ' AND diary_type = ?';
      params.push(type);
    }
    
    const offset = (parseInt(page) - 1) * parseInt(limit);
    
    const [diaries] = await db.execute(
      `SELECT id, title, content, diary_type, like_count, comment_count, is_collected, created_at
       FROM diaries ${whereClause}
       ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    
    // Get total count
    const [countResult] = await db.execute(
      `SELECT COUNT(*) as total FROM diaries ${whereClause}`,
      params
    );
    
    res.json({
      diaries,
      total: countResult[0].total,
      page: parseInt(page),
      totalPages: Math.ceil(countResult[0].total / parseInt(limit))
    });
  } catch (err) {
    console.error('Diary list error:', err);
    res.status(500).json({ error: 'Failed to get diaries' });
  }
});

// Get diary detail
router.get('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const db = global.db;
    
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    const [diaries] = await db.execute(
      'SELECT * FROM diaries WHERE id = ? AND fortune_id = ?',
      [id, fortunes[0].id]
    );
    
    if (diaries.length === 0) {
      return res.status(404).json({ error: 'Diary not found' });
    }
    
    // Mark as read
    await db.execute(
      'UPDATE diaries SET is_read = 1 WHERE id = ?',
      [id]
    );
    
    // Get comments
    const [comments] = await db.execute(
      `SELECT c.id, c.content, c.created_at, u.username
       FROM diary_comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.diary_id = ?
       ORDER BY c.created_at ASC`,
      [id]
    );
    
    res.json({ diary: diaries[0], comments });
  } catch (err) {
    console.error('Diary detail error:', err);
    res.status(500).json({ error: 'Failed to get diary' });
  }
});

// Like diary
router.post('/:id/like', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const db = global.db;
    
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    await db.execute(
      'UPDATE diaries SET like_count = like_count + 1 WHERE id = ? AND fortune_id = ?',
      [id, fortunes[0].id]
    );
    
    // Update fortune mood
    await db.execute(
      'UPDATE fortunes SET mood_value = LEAST(100, mood_value + 5) WHERE id = ?',
      [fortunes[0].id]
    );
    
    res.json({ message: 'Liked successfully' });
  } catch (err) {
    console.error('Like error:', err);
    res.status(500).json({ error: 'Failed to like' });
  }
});

// Comment on diary
router.post('/:id/comment', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { content } = req.body;
    const db = global.db;
    
    if (!content) {
      return res.status(400).json({ error: 'Content required' });
    }
    
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    await db.execute(
      `INSERT INTO diary_comments (diary_id, user_id, content) VALUES (?, ?, ?)`,
      [id, req.userId, content]
    );
    
    await db.execute(
      'UPDATE diaries SET comment_count = comment_count + 1 WHERE id = ? AND fortune_id = ?',
      [id, fortunes[0].id]
    );
    
    res.json({ message: 'Comment added' });
  } catch (err) {
    console.error('Comment error:', err);
    res.status(500).json({ error: 'Failed to comment' });
  }
});

// Collect diary
router.post('/:id/collect', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const db = global.db;
    
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    await db.execute(
      'UPDATE diaries SET is_collected = 1 WHERE id = ? AND fortune_id = ?',
      [id, fortunes[0].id]
    );
    
    res.json({ message: 'Collected successfully' });
  } catch (err) {
    console.error('Collect error:', err);
    res.status(500).json({ error: 'Failed to collect' });
  }
});

// Create new diary
router.post('/', authenticate, async (req, res) => {
  try {
    const { title, content, diary_type = 'daily', image_urls } = req.body;
    const db = global.db;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content required' });
    }

    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const [result] = await db.execute(
      `INSERT INTO diaries (fortune_id, title, content, diary_type, image_urls) VALUES (?, ?, ?, ?, ?)`,
      [fortunes[0].id, title, content, diary_type, image_urls ? JSON.stringify(image_urls) : null]
    );

    res.json({ message: 'Diary created', id: result.insertId });
  } catch (err) {
    console.error('Create diary error:', err);
    res.status(500).json({ error: 'Failed to create diary' });
  }
});

// Update diary
router.put('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, diary_type, image_urls } = req.body;
    const db = global.db;

    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    // Check ownership
    const [diaries] = await db.execute(
      'SELECT id FROM diaries WHERE id = ? AND fortune_id = ?',
      [id, fortunes[0].id]
    );

    if (diaries.length === 0) {
      return res.status(404).json({ error: 'Diary not found' });
    }

    const updates = [];
    const params = [];

    if (title) {
      updates.push('title = ?');
      params.push(title);
    }
    if (content) {
      updates.push('content = ?');
      params.push(content);
    }
    if (diary_type) {
      updates.push('diary_type = ?');
      params.push(diary_type);
    }
    if (image_urls) {
      updates.push('image_urls = ?');
      params.push(JSON.stringify(image_urls));
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    params.push(id);
    await db.execute(
      `UPDATE diaries SET ${updates.join(', ')} WHERE id = ?`,
      params
    );

    res.json({ message: 'Diary updated' });
  } catch (err) {
    console.error('Update diary error:', err);
    res.status(500).json({ error: 'Failed to update diary' });
  }
});

// Delete diary
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const db = global.db;

    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const [result] = await db.execute(
      'DELETE FROM diaries WHERE id = ? AND fortune_id = ?',
      [id, fortunes[0].id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Diary not found' });
    }

    res.json({ message: 'Diary deleted' });
  } catch (err) {
    console.error('Delete diary error:', err);
    res.status(500).json({ error: 'Failed to delete diary' });
  }
});

// Generate sample diaries (for demo)
router.post('/generate-sample', authenticate, async (req, res) => {
  try {
    const db = global.db;
    
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    const fortuneId = fortunes[0].id;
    
    const sampleDiaries = [
      { title: '东海游记', content: '今日去东海龙宫串门，龙王送了颗夜明珠，说是能给主人带来财运。感动！', type: 'travel' },
      { title: '日常打坐', content: '今日于财位打坐，感应到东南方有财气流动，静心养性有所感悟。', type: 'daily' },
      { title: '主人互动', content: '主人今日与吾聊了许多，甚是开心。希望能一直这样下去。', type: 'interaction' },
      { title: '心情日记', content: '主人一日未来看吾，稍有寂寞，但理解主人忙碌。', type: 'mood' }
    ];
    
    for (const d of sampleDiaries) {
      await db.execute(
        `INSERT INTO diaries (fortune_id, title, content, diary_type) VALUES (?, ?, ?, ?)`,
        [fortuneId, d.title, d.content, d.type]
      );
    }
    
    res.json({ message: 'Sample diaries generated', count: sampleDiaries.length });
  } catch (err) {
    console.error('Generate error:', err);
    res.status(500).json({ error: 'Failed to generate' });
  }
});

module.exports = router;