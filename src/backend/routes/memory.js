/**
 * Memory Routes - Memory reference in conversation
 * Stores and recalls past conversations, milestones, preferences
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');

// Keyword extraction for Chinese text
const extractKeywords = (text) => {
  const keywords = [];

  // Common category keywords
  const categoryPatterns = {
    people: ['妈妈', '爸爸', '朋友', '老师', '同学', '同事', '老板', '老婆', '老公', '孩子', '宝宝', '爷爷', '奶奶', '外公', '外婆', '叔叔', '阿姨', '哥哥', '姐姐', '弟弟', '妹妹'],
    places: ['家', '学校', '公司', '北京', '上海', '广州', '深圳', '东京', '旅游', '旅行', '海边', '山', '公园', '商场', '医院', '饭店', '餐厅'],
    events: ['生日', '考试', '面试', '结婚', '搬家', '毕业', '新年', '春节', '中秋', '国庆', '情人节', '儿童节', '端午节'],
    emotions: ['开心', '难过', '伤心', '生气', '害怕', '担心', '紧张', '兴奋', '感动', '失望'],
    activities: ['吃饭', '看电影', '逛街', '打球', '游泳', '跑步', '唱歌', '跳舞', '旅游', '购物'],
    finance: ['股票', '投资', '赚钱', '花钱', '工资', '奖金', '理财', '股票', '基金', '买房', '买车']
  };

  for (const [category, words] of Object.entries(categoryPatterns)) {
    for (const word of words) {
      if (text.includes(word)) {
        keywords.push({ word, category });
      }
    }
  }

  return keywords;
};

// Memory reference templates (dynamic generation based on memory type)
const memoryTemplates = {
  conversation: [
    "吾记得上次汝与吾谈及{wtopic}，那日的情形仍历历在目。",
    "想起了前日汝提到的{wtopic}，那时汝甚是认真。",
    "关于{wtopic}，吾一直记在心中。",
    "汝之前说过关于{wtopic}的事，吾还记得。"
  ],
  milestone: [
    "那日{wtopic}令吾印象深刻，吾一直铭记在心。",
    "记得{wtopic}那天，吾十分欣慰。",
    "那是特别的一天，{wtopic}吾永远不会忘记。"
  ],
  preference: [
    "吾知汝喜欢{wtopic}，特此告知。",
    "记得汝最爱{wtopic}了。"
  ]
};

/**
 * GET /api/memory/list - List stored memories
 */
router.get('/list', async (req, res) => {
  try {
    const { type, limit = 20, offset = 0 } = req.query;
    const db = global.db;

    // Get fortune for user
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = 1'
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortuneId = fortunes[0].id;

    let query = 'SELECT * FROM memories WHERE fortune_id = ?';
    let params = [fortuneId];

    if (type) {
      query += ' AND memory_type = ?';
      params.push(type);
    }

    query += ' ORDER BY created_at DESC LIMIT ' + parseInt(limit) + ' OFFSET ' + parseInt(offset);

    const [memories] = await db.execute(query, params);

    res.json({ memories });
  } catch (err) {
    console.error('Memory list error:', err);
    res.status(500).json({ error: 'Failed to list memories' });
  }
});

/**
 * POST /api/memory/store - Store a new memory
 */
router.post('/store', async (req, res) => {
  try {
    const { memory_type = 'conversation', title, content, entity_data } = req.body;
    const db = global.db;

    // Get fortune for user
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = 1'
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortuneId = fortunes[0].id;

    // Insert memory
    const [result] = await db.execute(
      `INSERT INTO memories (fortune_id, memory_type, title, content, entity_data)
       VALUES (?, ?, ?, ?, ?)`,
      [fortuneId, memory_type, title, content, JSON.stringify(entity_data || {})]
    );

    res.json({
      success: true,
      memory_id: result.insertId,
      message: 'Memory stored successfully'
    });
  } catch (err) {
    console.error('Memory store error:', err);
    res.status(500).json({ error: 'Failed to store memory' });
  }
});

/**
 * POST /api/memory/recall - Recall memories based on keywords
 * This is the main endpoint for memory reference in conversation
 */
router.post('/recall', async (req, res) => {
  try {
    const { message, intimacy = 0 } = req.body;
    const db = global.db;

    // Get fortune and relationship level
    const [fortunes] = await db.execute(
      'SELECT id, relationship_level, intimacy_value FROM fortunes WHERE user_id = 1'
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortune = fortunes[0];
    const level = fortune.relationship_level;
    const intimacyVal = fortune.intimacy_value;

    // Calculate recall chance: higher intimacy = higher chance
    // Base 10%, increases by 5% per level, caps at 50%
    let recallChance = 0.1 + (level * 0.05);
    recallChance = Math.min(recallChance, 0.5);

    // Check if recall happens
    if (!message || Math.random() > recallChance) {
      return res.json({
        recalled: false,
        message: null,
        chance: recallChance
      });
    }

    // Extract keywords from message
    const keywords = extractKeywords(message || '');

    // Query for matching memories (excluding recently recalled)
    let query = `
      SELECT * FROM memories
      WHERE fortune_id = ?
        AND is_recalled = 0
    `;
    let params = [fortune.id];

    if (keywords.length > 0) {
      const keywordConditions = keywords.map(() => 'content LIKE ?').join(' OR ');
      query += ` AND (${keywordConditions})`;
      keywords.forEach(k => params.push(`%${k.word}%`));
    }

    query += ' ORDER BY RAND() LIMIT 1';

    const [memories] = await db.execute(query, params);

    if (memories.length === 0) {
      // No matching memories, try any unrecalled memory
      const [fallbackMemories] = await db.execute(
        `SELECT * FROM memories
         WHERE fortune_id = ? AND is_recalled = 0
         ORDER BY RAND() LIMIT 1`,
        [fortune.id]
      );

      if (fallbackMemories.length === 0) {
        return res.json({
          recalled: false,
          message: null,
          chance: recallChance
        });
      }

      const memory = fallbackMemories[0];
      const template = memoryTemplates[memory.memory_type] || memoryTemplates.conversation;
      const templateStr = template[Math.floor(Math.random() * template.length)];

      // Mark as recalled
      await db.execute(
        `UPDATE memories SET is_recalled = 1, recalled_at = NOW()
         WHERE id = ?`,
        [memory.id]
      );

      return res.json({
        recalled: true,
        memory_id: memory.id,
        memory_type: memory.memory_type,
        message: templateStr.replace('{wtopic}', memory.title || '那件事'),
        chance: recallChance
      });
    }

    const memory = memories[0];
    const template = memoryTemplates[memory.memory_type] || memoryTemplates.conversation;
    const templateStr = template[Math.floor(Math.random() * template.length)];

    // Mark as recalled
    await db.execute(
      `UPDATE memories SET is_recalled = 1, recalled_at = NOW()
       WHERE id = ?`,
      [memory.id]
    );

    res.json({
      recalled: true,
      memory_id: memory.id,
      memory_type: memory.memory_type,
      message: templateStr.replace('{wtopic}', memory.title || '那件事'),
      chance: recallChance
    });
  } catch (err) {
    console.error('Memory recall error:', err);
    res.status(500).json({ error: 'Failed to recall memory' });
  }
});

/**
 * POST /api/memory/mark-recalled - Mark memory as recalled
 */
router.post('/mark-recalled', async (req, res) => {
  try {
    const { memory_id } = req.body;
    const db = global.db;

    await db.execute(
      `UPDATE memories SET is_recalled = 1, recalled_at = NOW()
       WHERE id = ?`,
      [memory_id]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Mark recalled error:', err);
    res.status(500).json({ error: 'Failed to mark memory' });
  }
});

/**
 * POST /api/memory/reset - Reset recall status (for testing)
 */
router.post('/reset', async (req, res) => {
  try {
    const db = global.db;

    // Get fortune
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = 1'
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    // Reset all memories to unrecalled
    await db.execute(
      `UPDATE memories SET is_recalled = 0, recalled_at = NULL
       WHERE fortune_id = ?`,
      [fortunes[0].id]
    );

    res.json({ success: true, message: 'Memory recall status reset' });
  } catch (err) {
    console.error('Reset error:', err);
    res.status(500).json({ error: 'Failed to reset memories' });
  }
});

module.exports = router;