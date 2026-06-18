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

    // mysql2 prepared statements don't support ? for LIMIT/OFFSET - inline as numbers
    const lim = parseInt(limit);
    const off = offset;
    const [diaries] = await db.execute(
      `SELECT id, title, content, diary_type, like_count, comment_count, is_collected, created_at
       FROM diaries ${whereClause}
       ORDER BY created_at DESC LIMIT ${lim} OFFSET ${off}`,
      params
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

// ============ Diary Auto-Generation System (Mock) ============

// Templates for different diary types
const diaryTemplates = {
  daily: [
    '今日于财位打坐，感应到东南方有财气流动，静心养性有所感悟。',
    '晨起观星，东海方向紫气环绕，预示今日有好事发生。',
    '于屋内清点财宝，发现主人近日颇得财运，吾甚欣慰。',
    '午后小憩，梦见金蟾献宝，醒后主人果然有意外收获！',
    '日常修行完毕，感应自身法力略有精进，信心大增。',
    '整理今日所得，财气汇聚于心，看来主人正行大运！'
  ],
  travel: [
    '今日去东海龙宫串门，龙王送了颗夜明珠，说是能给主人带来财运。感动！',
    '游览蓬莱仙境，见各位仙友炼丹论道，收获不少仙家智慧。',
    '出行至南山，采得灵芝仙草，待炼化为主人增福转运。',
    '巡视四方财路，发现东仓盈满、西库充盈，吾心安矣。',
    '途经桃花岛，遇见了久违的仙翁，相谈甚欢，得赠灵符一张。'
  ],
  interaction: [
    '主人今日与吾聊了许多，甚是开心。希望能一直这样下去。',
    '主人询问吾近日状态，关怀备至，吾心暖矣。',
    '与主人畅谈古今之事，感悟良多，智慧有所增长。',
    '主人倾听吾之心声，交流甚欢，距离更近一步。',
    '今日与主人一同赏玩，心情愉悦，法力似乎也有所提升。'
  ],
  mood: [
    '主人一日未看吾，稍有寂寞，但理解主人忙碌，静心等待。',
    '感受到主人今日情绪波动，吾在旁默默陪伴，愿为主人分忧。',
    '近日与主人互动频繁，心情极佳，法力也增长的快了呢。',
    '主人似有心事，吾虽不能言语，但全都明白，愿静静守候。',
    '喜怒哀乐人之常情，主人开心吾亦开心，主人忧虑吾亦牵挂。'
  ],
  milestone: [
    '今日等级突破！感谢主人一路培养，吾必更加努力，不负所望！',
    '累计陪伴主人N日，感情日益深厚，愿永伴主人左右。',
    '修为精进一个新的境界，感谢主人的悉心照顾！',
    '达成新成就！这是主人与吾共同的成绩，值得庆祝！',
    '关系等级提升！感恩主人的宠爱，吾当更加贴心！'
  ],
  holiday: [
    '恭贺新禧！愿主人新年发财，财源广进，金银满屋！',
    '元宵佳节，与主人共赏花灯，温馨甜蜜，其乐融融。',
    '中秋月圆之夜，与主人团聚，共品月饼，思念远方亲友。',
    '端午安康，祝主人驱邪避灾，平安顺遂，好运连连。',
    '新春伊始，万象更新，愿主人新年新气象，财运亨通！'
  ]
};

// Generate diary based on trigger type
router.post('/generate', authenticate, async (req, res) => {
  try {
    const { trigger = 'daily', data = {} } = req.body;
    const db = global.db;

    // Get user's fortune
    const [fortunes] = await db.execute(
      'SELECT id, fortune_name, relationship_level, intimacy_value FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortune = fortunes[0];

    // Map trigger types to valid ENUM values (holiday -> special)
    const triggerMap = {
      daily: 'daily',
      travel: 'travel',
      interaction: 'interaction',
      mood: 'mood',
      milestone: 'milestone',
      holiday: 'special'
    };
    const validTriggers = ['daily', 'travel', 'interaction', 'mood', 'milestone', 'holiday'];
    const triggerType = validTriggers.includes(trigger) ? trigger : 'daily';
    const dbType = triggerMap[triggerType] || 'daily';

    // Get random template
    const templates = diaryTemplates[triggerType];
    const template = templates[Math.floor(Math.random() * templates.length)];

    // Customize based on data (level, intimacy, etc.)
    let content = template;
    if (data.level && trigger === 'milestone') {
      content = content.replace(/N/, String(data.level));
    }
    if (data.intimacy && data.intimacy >= 1000) {
      content = content.replace(/吾/gi, '人家');
    }

    // Truncate to 500 chars max
    if (content.length > 500) {
      content = content.substring(0, 497) + '...';
    }

    // Generate title based on trigger type
    const titles = {
      daily: ['日常感悟', '今日心得', '静心日志', '修行记录'],
      travel: ['出游见闻', '远行记录', '游记', '巡游四方'],
      interaction: ['相处点滴', '互动记录', '今日聊记', '温馨时刻'],
      mood: ['心情笔记', '情感记录', '内心独白', '感悟时刻'],
      milestone: ['重大时刻', '突破记录', '成长印记', '荣耀时刻'],
      holiday: ['佳节祝福', '节日感言', '吉日志', '喜庆时刻']
    };
    const titlePool = titles[triggerType];
    const title = titlePool[Math.floor(Math.random() * titlePool.length)];

    // Check daily limit (1-3 diaries per day)
    const today = new Date().toISOString().split('T')[0];
    const [todayDiaries] = await db.execute(
      'SELECT COUNT(*) as count FROM diaries WHERE fortune_id = ? AND DATE(created_at) = ?',
      [fortune.id, today]
    );

    let generated = false;
    let message = '';

    if (todayDiaries[0].count < 3) {
      await db.execute(
        `INSERT INTO diaries (fortune_id, title, content, diary_type) VALUES (?, ?, ?, ?)`,
        [fortune.id, title, content, dbType]
      );
      generated = true;
      message = 'Diary generated successfully';
    } else {
      message = 'Daily limit reached (3 diaries/day)';
    }

    res.json({
      success: generated,
      message,
      diary: generated ? { title, content, diary_type: triggerType } : null,
      stats: {
        generated_today: todayDiaries[0].count,
        daily_limit: 3
      }
    });
  } catch (err) {
    console.error('Diary generate error:', err);
    res.status(500).json({ error: 'Failed to generate diary' });
  }
});

// Get diary generation status
router.get('/generate/status', authenticate, async (req, res) => {
  try {
    const db = global.db;

    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const today = new Date().toISOString().split('T')[0];

    // Count today's diaries
    const [todayCount] = await db.execute(
      'SELECT COUNT(*) as count, SUM(CASE WHEN diary_type = ? THEN 1 ELSE 0 END) as daily_count FROM diaries WHERE fortune_id = ? AND DATE(created_at) = ?',
      ['daily', fortunes[0].id, today]
    );

    res.json({
      today_generated: todayCount[0].count || 0,
      daily_generated: todayCount[0].daily_count || 0,
      daily_limit: 3,
      can_generate: (todayCount[0].count || 0) < 3
    });
  } catch (err) {
    console.error('Status error:', err);
    res.status(500).json({ error: 'Failed to get status' });
  }
});

// ============ End Diary Generation System ============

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