/**
 * Task Routes - Daily tasks and quest system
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

// Get tasks
router.get('/list', authenticate, async (req, res) => {
  try {
    const { type = 'all' } = req.query;
    const db = global.db;
    
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    let whereClause = 'WHERE fortune_id = ? AND expires_at > NOW()';
    const params = [fortunes[0].id];
    
    if (type !== 'all') {
      whereClause += ' AND task_type = ?';
      params.push(type);
    }
    
    const [tasks] = await db.execute(
      `SELECT * FROM user_tasks ${whereClause} ORDER BY task_type, created_at DESC`,
      params
    );
    
    res.json({ tasks });
  } catch (err) {
    console.error('Task list error:', err);
    res.status(500).json({ error: 'Failed to get tasks' });
  }
});

// Complete task
router.post('/complete', authenticate, async (req, res) => {
  try {
    const { task_id } = req.body;
    const db = global.db;
    
    const [fortunes] = await db.execute(
      'SELECT id, coin_balance, intimacy_value FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    const fortune = fortunes[0];
    
    // Get task
    const [tasks] = await db.execute(
      'SELECT * FROM user_tasks WHERE id = ? AND fortune_id = ? AND is_completed = 0',
      [task_id, fortune.id]
    );
    
    if (tasks.length === 0) {
      return res.status(404).json({ error: 'Task not found or already completed' });
    }
    
    const task = tasks[0];
    
    // Check if progress met
    if (task.progress_current < task.progress_target) {
      return res.status(400).json({ error: 'Task progress not met' });
    }
    
    // Mark complete
    await db.execute(
      `UPDATE user_tasks SET is_completed = 1, completed_at = NOW() WHERE id = ?`,
      [task_id]
    );
    
    // Award coins
    if (task.reward_coins > 0) {
      await db.execute(
        'UPDATE fortunes SET coin_balance = coin_balance + ?, intimacy_value = intimacy_value + 15 WHERE id = ?',
        [task.reward_coins, fortune.id]
      );
    }
    
    // Update mood
    await db.execute(
      'UPDATE fortunes SET mood_value = LEAST(100, mood_value + 15) WHERE id = ?',
      [fortune.id]
    );
    
    res.json({
      message: 'Task completed',
      rewards: {
        coins: task.reward_coins,
        intimacy: 15,
        mood: 15
      }
    });
  } catch (err) {
    console.error('Complete task error:', err);
    res.status(500).json({ error: 'Failed to complete task' });
  }
});

// Generate daily tasks
router.post('/generate-daily', authenticate, async (req, res) => {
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
    
    // Clear expired tasks
    await db.execute(
      'DELETE FROM user_tasks WHERE fortune_id = ? AND expires_at < NOW()',
      [fortuneId]
    );
    
    // Daily task templates
    const dailyTemplates = [
      { title: '与财神对话5分钟', description: '与财神进行文字或语音交流', target: 1, reward: 50 },
      { title: '完成1次喂食', description: '使用食物道具投喂财神', target: 1, reward: 30 },
      { title: '查看今日日记', description: '阅读财神今日撰写的日记', target: 1, reward: 20 }
    ];
    
    // Check if daily tasks exist
    const [existing] = await db.execute(
      `SELECT COUNT(*) as cnt FROM user_tasks WHERE fortune_id = ? AND task_type = 'daily' AND expires_at > NOW()`,
      [fortuneId]
    );
    
    if (existing[0].cnt > 0) {
      return res.json({ message: 'Daily tasks already exist' });
    }
    
    // Create daily tasks
    const expiresAt = new Date();
    expiresAt.setHours(23, 59, 59, 999);
    
    for (const t of dailyTemplates) {
      await db.execute(
        `INSERT INTO user_tasks (fortune_id, task_type, title, description, reward_coins, progress_target, expires_at)
         VALUES (?, 'daily', ?, ?, ?, ?, ?)`,
        [fortuneId, t.title, t.description, t.reward, t.target, expiresAt]
      );
    }
    
    res.json({ message: 'Daily tasks generated', count: dailyTemplates.length });
  } catch (err) {
    console.error('Generate daily error:', err);
    res.status(500).json({ error: 'Failed to generate tasks' });
  }
});

// Update task progress
router.post('/progress', authenticate, async (req, res) => {
  try {
    const { task_id, progress } = req.body;
    const db = global.db;
    
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    await db.execute(
      'UPDATE user_tasks SET progress_current = ? WHERE id = ? AND fortune_id = ?',
      [progress, task_id, fortunes[0].id]
    );
    
    // Auto-complete if target met
    const [tasks] = await db.execute(
      'SELECT progress_target FROM user_tasks WHERE id = ?',
      [task_id]
    );
    
    if (tasks.length > 0 && progress >= tasks[0].progress_target) {
      await db.execute(
        'UPDATE user_tasks SET is_completed = 1, completed_at = NOW() WHERE id = ?',
        [task_id]
      );
    }
    
    res.json({ message: 'Progress updated' });
  } catch (err) {
    console.error('Progress update error:', err);
    res.status(500).json({ error: 'Failed to update progress' });
  }
});

module.exports = router;