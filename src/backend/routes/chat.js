/**
 * Chat Routes - Messaging and AI responses
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { getLLMSettings } = require('../lib/llm-helper');
const growth = require('../services/growthService');

// Call LLM API
async function callLLM(settings, userMessage, fortuneContext, fortuneInfo = {}) {
  let endpoint = settings.apiEndpoint || 'https://api.moonshot.cn/v1';
  if (!endpoint.includes('/chat/completions')) {
    endpoint = endpoint.endsWith('/v1') ? endpoint + '/chat/completions' : endpoint + '/v1/chat/completions';
  }

  const key = settings.apiKey;
  const model = settings.model;

  // Use fortune-specific prompt or default
  const defaultPrompt = `你是一个名叫${fortuneInfo.name || '赵公明'}的财神，性格温和但有点傲娇，会关心人但嘴上不承认。你叫用户"主人"。根据用户的心情用合适的语气回复。`;
  const systemPrompt = fortuneInfo.prompt_template || defaultPrompt;

  const userPrompt = `用户说: "${userMessage}"\n财神心情值: ${fortuneContext.mood}/100\n关系等级: ${fortuneContext.level}\n请用一句话回复，简洁有趣。`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + key
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: settings.temperature || 0.7,
        max_tokens: settings.maxTokens || 500
      })
    });

    if (!response.ok) {
      console.error('LLM API error:', response.status);
      return null;
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || null;
  } catch (err) {
    console.error('callLLM error:', err);
    return null;
  }
}

// Middleware to verify token
const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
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

    // Get fortune for this user with fortune_type info
    const [fortunes] = await db.execute(
      `SELECT f.id, f.mood_value, f.relationship_level, f.is_online, f.fortune_code,
              ft.prompt_template, ft.catchphrase, ft.name as fortune_name
       FROM fortunes f
       LEFT JOIN fortune_types ft ON f.fortune_code = ft.code
       WHERE f.user_id = ?`,
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortune = fortunes[0];

    // Get LLM settings from helper
    let llmSettings = { apiEndpoint: '', apiKey: '', model: 'moonshot-v1-8k' };
    try {
      llmSettings = await getLLMSettings(db, req.userId);
    } catch (e) {
      console.error('[Chat] getLLMSettings failed:', e.message);
    }
    console.log('[Chat] LLM Settings - endpoint:', llmSettings?.apiEndpoint, 'key:', llmSettings?.apiKey ? 'yes' : 'no');

    // Save user message
    await db.execute(
      `INSERT INTO messages (fortune_id, sender_type, content, message_type)
       VALUES (?, 'user', ?, ?)`,
      [fortune.id, content, message_type]
    );

    // Try to call LLM API first
    let aiResponse = null;
    let llmSource = 'mock';   // tracks where the reply came from
    let llmError = null;
    if (llmSettings.apiEndpoint && llmSettings.apiKey) {
      try {
        aiResponse = await callLLM(llmSettings, content, {
          mood: fortune.mood_value,
          level: fortune.relationship_level
        }, {
          name: fortune.fortune_name,
          prompt_template: fortune.prompt_template
        });
        if (aiResponse) {
          llmSource = 'llm';
          console.log('[Chat] LLM response:', aiResponse);
        } else {
          llmError = 'LLM returned empty response';
        }
      } catch (err) {
        llmError = err.message;
        console.error('[Chat] LLM call failed:', err);
      }
    } else {
      llmError = 'No LLM API configured for this user (use 设置 page to add an API key)';
    }

    // Fallback to mock if LLM failed
    const responseMood = fortune.mood_value;
    if (!aiResponse) {
      if (responseMood >= 80) {
        aiResponse = "早安！今日天气甚好，吾感应到财气旺盛！";
      } else if (responseMood >= 60) {
        aiResponse = mockResponses[Math.floor(Math.random() * mockResponses.length)];
      } else if (responseMood >= 40) {
        aiResponse = "...尚可。汝有何事？";
      } else {
        aiResponse = "吾已知晓。没什么事的话，吾便先去打坐了。";
      }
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

    // Trigger growth system: chat rewards (coins/intimacy/mood),
    // auto-task-progress, character-drift based on message content,
    // achievement check
    const growthResult = await growth.recordEvent(req.userId, {
      type: 'chat',
      text: content
    });

    res.json({
      message: aiResponse,
      source: llmSource,         // 'llm' = real AI, 'mock' = fallback canned response
      llmError: llmError,        // present when LLM call did not succeed
      sentiment: responseMood >= 60 ? 'positive' : responseMood >= 40 ? 'neutral' : 'negative',
      reply_type: fortune.is_online ? 'realtime' : 'cloud',
      growth: growthResult ? {
        coins_gained: growthResult.reward.coins,
        intimacy_gained: growthResult.reward.intimacy,
        mood_gained: growthResult.reward.mood,
        new_balance: growthResult.new_balance,
        new_achievements: growthResult.new_achievements,
        drift: growthResult.drift
      } : null
    });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

// Get message history
router.get('/history', authenticate, async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(200, parseInt(req.query.limit) || 20));
    const offset = Math.max(0, parseInt(req.query.offset) || 0);
    const db = global.db;

    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    // Use query (not execute) for LIMIT/OFFSET because mysql2 execute()
    // has issues with prepared LIMIT placeholders.
    const [messages] = await db.query(
      `SELECT id, sender_type, content, message_type, is_read, created_at
       FROM messages WHERE fortune_id = ?
       ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`,
      [fortunes[0].id]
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

// Test chat endpoint (for admin to test prompt)
router.post('/test', async (req, res) => {
  try {
    const { content, apiKey, apiEndpoint, model, promptTemplate } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Content required' });
    }

    const db = global.db;

    // Use provided settings or get from user 173
    let llmSettings = { apiKey: '', apiEndpoint: 'https://api.moonshot.cn/v1/chat/completions', model: 'moonshot-v1-8k', temperature: 0.7, maxTokens: 500 };

    if (apiKey) {
      llmSettings.apiKey = apiKey;
      if (apiEndpoint) llmSettings.apiEndpoint = apiEndpoint;
      if (model) llmSettings.model = model;
    } else {
      // Try to get from user 173's settings
      try {
        const userSettings = await getLLMSettings(db, 173);
        if (userSettings.apiKey) llmSettings.apiKey = userSettings.apiKey;
        if (userSettings.apiEndpoint) llmSettings.apiEndpoint = userSettings.apiEndpoint;
        if (userSettings.model) llmSettings.model = userSettings.model;
      } catch (e) {
        console.log('[Chat Test] Using default settings');
      }
    }

    // Get system prompt from admin_settings or use default
    let systemPrompt = '你是财神赵公明，掌管财富的神明。性格温和，回复简短有趣。';
    if (promptTemplate) {
      systemPrompt = promptTemplate;
    } else {
      try {
        const [settings] = await db.execute(
          'SELECT setting_value FROM admin_settings WHERE setting_key = ?',
          ['prompt_template']
        );
        if (settings.length > 0 && settings[0].setting_value) {
          systemPrompt = settings[0].setting_value;
        }
      } catch (e) {
        console.log('[Chat Test] Using default system prompt');
      }
    }

    console.log('[Chat Test] Using system prompt:', systemPrompt);
    console.log('[Chat Test] LLM Settings - endpoint:', llmSettings?.apiEndpoint, 'key:', llmSettings?.apiKey ? 'yes' : 'no');

    if (!llmSettings.apiKey) {
      return res.status(400).json({ error: 'No API key provided and no user settings found' });
    }

    // Call LLM using existing function
    const fortuneContext = { mood: 60, level: 1 };
    const reply = await callLLM(llmSettings, content, fortuneContext);

    if (!reply) {
      return res.status(500).json({ error: 'Failed to get response from LLM' });
    }

    res.json({ reply: reply });
  } catch (err) {
    console.error('Chat test error:', err);
    res.status(500).json({ error: 'Chat test failed: ' + err.message });
  }
});

module.exports = router;