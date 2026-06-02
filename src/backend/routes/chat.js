/**
 * Chat Routes - Messaging and AI responses
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { getLLMSettings } = require('../lib/llm-helper');

// Middleware to verify token
const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      // For demo/testing: allow test user
      req.userId = 1;
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    // For demo: allow test user
    req.userId = 1;
    next();
  }
};

// Mock AI responses for development
const mockResponses = [
  "今日财运甚佳，东南方有财气流动，宜静心养性。",
  "吾观汝面色红润，近期必有好事临门。",
  "钱财乃身外之物，但多多益善，善哉善哉。",
  "昨日种种譬如昨日死，今日种种譬如今日生。",
  "顺应天道，该来的总会来的。",
  "善有善报，继续行善积德便是。",
  "吾已感应到此乃大吉之日，宜开业、动土、祈福。",
  "天机不可泄露，但老夫观你日后必发大财！"
];

// Memory reference templates
const memoryTemplates = {
  conversation: [
    "上次聊的话题，我还记得呢。",
    "想起汝提到的那些事。",
    "关于那件事，我一直记着。"
  ],
  milestone: [
    "那天的情形，我印象深刻。",
    "那天真是难忘的一天。",
    "我一直记得那个重要的时刻。"
  ],
  preference: [
    "记得汝喜欢这个。",
    "汝最爱这个了。"
  ]
};

// Simplified memory recall logic
async function recallMemory(db, fortuneId, message) {
  if (!message) return null;

  // Extract simple keywords
  const keywords = [];
  const allKeywords = ['妈', '爸', '股票', '投资', '钱', '生日', '旅游', '海边', '家', '工作'];

  for (const kw of allKeywords) {
    if (message.includes(kw)) keywords.push(kw);
  }

  let query = `SELECT * FROM memories WHERE fortune_id = ? AND is_recalled = 0`;
  let params = [fortuneId];

  if (keywords.length > 0) {
    const cond = keywords.map(() => 'content LIKE ?').join(' OR ');
    query += ` AND (${cond})`;
    keywords.forEach(k => params.push(`%${k}%`));
    query += ' ORDER BY created_at DESC LIMIT 1';
  } else {
    query += ' ORDER BY RAND() LIMIT 1';
  }

  const [memories] = await db.execute(query, params);

  if (memories.length > 0) {
    const mem = memories[0];
    const templates = memoryTemplates[mem.memory_type] || memoryTemplates.conversation;
    const topic = mem.title || '那件事';
    const text = templates[Math.floor(Math.random() * templates.length)];

    // Mark as recalled
    await db.execute(
      `UPDATE memories SET is_recalled = 1, recalled_at = NOW() WHERE id = ?`,
      [mem.id]
    );

    return `${topic}相关：${text}`;
  }

  return null;
}

// Send message and get AI response
router.post('/send', authenticate, async (req, res) => {
  try {
    const { content, message_type = 'text' } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Content required' });
    }

    const db = global.db;

    // Get fortune for this user
    const [fortunes] = await db.execute(
      'SELECT id, mood_value, relationship_level, is_online FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortune = fortunes[0];

    // Get LLM settings (user custom or default)
    const llmSettings = await getLLMSettings(db, req.userId);

    // Save user message
    await db.execute(
      `INSERT INTO messages (fortune_id, sender_type, content, message_type)
       VALUES (?, 'user', ?, ?)`,
      [fortune.id, content, message_type]
    );

    // Determine response mood based on fortune mood
    let responseMood = fortune.mood_value;

    // Generate mock AI response based on mood
    let aiResponse;
    if (responseMood >= 80) {
      aiResponse = "早安！今日天气甚好，吾感应到财气旺盛！对了，昨夜吾梦见汝发大财了哈哈哈！";
    } else if (responseMood >= 60) {
      aiResponse = mockResponses[Math.floor(Math.random() * mockResponses.length)];
    } else if (responseMood >= 40) {
      aiResponse = "...尚可。汝有何事？";
    } else {
      aiResponse = "吾已知晓。没什么事的话，吾便先去打坐了。";
    }

    // Memory reference (40% chance at level 3+)
    if (fortune.relationship_level >= 3 && Math.random() > 0.6) {
      const memoryRef = await recallMemory(db, fortune.id, content);
      if (memoryRef) {
        aiResponse += ' ' + memoryRef;
      }
    }

    // Save AI response
    await db.execute(
      `INSERT INTO messages (fortune_id, sender_type, content, message_type)
       VALUES (?, 'fortune', ?, 'text')`,
      [fortune.id, aiResponse]
    );

    // Record chat interaction
    await db.execute(
      `INSERT INTO interactions (fortune_id, interaction_type, mood_change, energy_change, intimacy_change)
       VALUES (?, 'chat', 10, -5, 5)`,
      [fortune.id]
    );

    // Update fortune last interaction
    await db.execute(
      `UPDATE fortunes SET mood_value = LEAST(100, mood_value + 10), last_interaction_at = NOW() WHERE id = ?`,
      [fortune.id]
    );

    res.json({
      message: aiResponse,
      sentiment: responseMood >= 60 ? 'positive' : responseMood >= 40 ? 'neutral' : 'negative',
      reply_type: fortune.is_online ? 'realtime' : 'cloud'
    });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

// Get message history
router.get('/history', authenticate, async (req, res) => {
  try {
    const { limit = 20, offset = 0 } = req.query;
    const db = global.db;

    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const [messages] = await db.execute(
      `SELECT id, sender_type, content, message_type, is_read, created_at
       FROM messages WHERE fortune_id = ?
       ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [fortunes[0].id, parseInt(limit), parseInt(offset)]
    );

    // Mark messages as read
    await db.execute(
      `UPDATE messages SET is_read = 1 WHERE fortune_id = ? AND is_read = 0`,
      [fortunes[0].id]
    );

    res.json({ messages: messages.reverse() });
  } catch (err) {
    console.error('History error:', err);
    res.status(500).json({ error: 'Failed to get history' });
  }
});

module.exports = router;