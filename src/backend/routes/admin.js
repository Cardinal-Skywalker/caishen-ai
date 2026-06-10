/**
 * Admin Routes - Admin management and global settings
 * Only admin users can access these routes
 */

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Middleware to verify admin token
const authenticateAdmin = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Verify user is admin
    if (!decoded.isAdmin) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    req.userId = decoded.userId;
    req.isAdmin = true;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// Initialize admin settings table
const initAdminSettings = async (db) => {
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS admin_settings (
        id INT PRIMARY KEY AUTO_INCREMENT,
        setting_key VARCHAR(100) NOT NULL UNIQUE,
        setting_value TEXT,
        updated_by INT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Insert default prompt template if not exists
    const [existing] = await db.execute(
      'SELECT id FROM admin_settings WHERE setting_key = ?',
      ['prompt_template']
    );

    if (existing.length === 0) {
      await db.execute(
        `INSERT INTO admin_settings (setting_key, setting_value) VALUES (?, ?)`,
        ['prompt_template', '你是财神赵公明，一位掌管财富的神明。你性格温和但有时也会捉弄人。回复要简短有趣，每次回复不超过50字。']
      );
    }

    // Insert default admin credentials if not exists
    const [adminExists] = await db.execute(
      'SELECT id FROM admin_settings WHERE setting_key = ?',
      ['admin_password_hash']
    );

    if (adminExists.length === 0) {
      // Default admin password: "admin123"
      const hash = await bcrypt.hash('admin123', 10);
      await db.execute(
        `INSERT INTO admin_settings (setting_key, setting_value) VALUES (?, ?)`,
        ['admin_password_hash', hash]
      );
    }

    return true;
  } catch (err) {
    console.error('Init admin settings error:', err);
    return false;
  }
};

// Initialize on first load
let initialized = false;

// Initialize admin settings
router.use(async (req, res, next) => {
  if (!initialized && global.db) {
    await initAdminSettings(global.db);
    initialized = true;
  }
  next();
});

// Admin Login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    const db = global.db;

    // For simplicity, check against environment variables or defaults
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
    const adminUsername = process.env.ADMIN_USERNAME || 'admin';

    if (username !== adminUsername) {
      return res.status(401).json({ error: 'Invalid admin credentials' });
    }

    if (password !== adminPassword) {
      return res.status(401).json({ error: 'Invalid admin credentials' });
    }

    // Generate admin token
    const token = jwt.sign(
      { userId: 0, username, isAdmin: true },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE || '24h' }
    );

    res.json({
      message: 'Admin login successful',
      token,
      user: { id: 0, username, isAdmin: true }
    });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Admin login failed' });
  }
});

// Get prompt template (admin only)
router.get('/prompt-template', authenticateAdmin, async (req, res) => {
  try {
    const db = global.db;

    const [settings] = await db.execute(
      'SELECT setting_value FROM admin_settings WHERE setting_key = ?',
      ['prompt_template']
    );

    if (settings.length === 0) {
      return res.json({
        promptTemplate: '你是财神赵公明，一位掌管财富的神明。你性格温和但有时也会捉弄人。回复要简短有趣，每次回复不超过50字。'
      });
    }

    res.json({
      promptTemplate: settings[0].setting_value
    });
  } catch (err) {
    console.error('Get prompt template error:', err);
    res.status(500).json({ error: 'Failed to get prompt template' });
  }
});

// Update prompt template (admin only)
router.put('/prompt-template', authenticateAdmin, async (req, res) => {
  try {
    const db = global.db;
    const { promptTemplate } = req.body;

    if (!promptTemplate) {
      return res.status(400).json({ error: 'promptTemplate required' });
    }

    // Upsert the prompt template
    await db.execute(
      `INSERT INTO admin_settings (setting_key, setting_value, updated_by)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE setting_value = ?, updated_by = ?`,
      ['prompt_template', promptTemplate, req.userId, promptTemplate, req.userId]
    );

    res.json({
      success: true,
      message: 'Prompt template updated',
      promptTemplate
    });
  } catch (err) {
    console.error('Update prompt template error:', err);
    res.status(500).json({ error: 'Failed to update prompt template' });
  }
});

// Get all admin settings (admin only)
router.get('/settings', authenticateAdmin, async (req, res) => {
  try {
    const db = global.db;

    const [settings] = await db.execute(
      'SELECT setting_key, setting_value, updated_at FROM admin_settings'
    );

    const result = {};
    for (const s of settings) {
      // Don't expose sensitive data
      if (s.setting_key !== 'admin_password_hash') {
        result[s.setting_key] = s.setting_value;
      }
    }

    res.json(result);
  } catch (err) {
    console.error('Get admin settings error:', err);
    res.status(500).json({ error: 'Failed to get admin settings' });
  }
});

// Get user list (admin only)
router.get('/users', authenticateAdmin, async (req, res) => {
  try {
    const db = global.db;

    const [users] = await db.execute(
      'SELECT id, username, nickname, created_at FROM users ORDER BY created_at DESC'
    );

    res.json({ users });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Failed to get users' });
  }
});

// Get all fortune types with prompts (admin only)
router.get('/fortune-types', authenticateAdmin, async (req, res) => {
  try {
    const db = global.db;

    const [fortuneTypes] = await db.execute(
      'SELECT id, code, name, title, avatar_emoji, prompt_template, personality, catchphrase, is_active, sort_order FROM fortune_types ORDER BY sort_order ASC'
    );

    res.json({
      success: true,
      fortune_types: fortuneTypes.map(ft => ({
        id: ft.id,
        code: ft.code,
        name: ft.name,
        title: ft.title,
        avatar_emoji: ft.avatar_emoji,
        prompt_template: ft.prompt_template,
        personality: ft.personality,
        catchphrase: ft.catchphrase,
        is_active: ft.is_active === 1,
        sort_order: ft.sort_order
      }))
    });
  } catch (err) {
    console.error('Get fortune types error:', err);
    res.status(500).json({ error: 'Failed to get fortune types' });
  }
});

// Update fortune type prompt template (admin only)
router.put('/fortune-types/:code/prompt', authenticateAdmin, async (req, res) => {
  try {
    const db = global.db;
    const { code } = req.params;
    const { promptTemplate, personality, catchphrase, isActive } = req.body;

    // Check if fortune type exists
    const [existing] = await db.execute(
      'SELECT id FROM fortune_types WHERE code = ?',
      [code]
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: 'Fortune type not found' });
    }

    // Build update query dynamically
    const updates = [];
    const params = [];

    if (promptTemplate !== undefined) {
      updates.push('prompt_template = ?');
      params.push(promptTemplate);
    }
    if (personality !== undefined) {
      updates.push('personality = ?');
      params.push(personality);
    }
    if (catchphrase !== undefined) {
      updates.push('catchphrase = ?');
      params.push(catchphrase);
    }
    if (isActive !== undefined) {
      updates.push('is_active = ?');
      params.push(isActive ? 1 : 0);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    params.push(code);

    await db.execute(
      `UPDATE fortune_types SET ${updates.join(', ')} WHERE code = ?`,
      params
    );

    res.json({
      success: true,
      message: '提示词已更新'
    });
  } catch (err) {
    console.error('Update fortune type prompt error:', err);
    res.status(500).json({ error: 'Failed to update fortune type prompt' });
  }
});

// Test chat with specific fortune type (admin only)
router.post('/fortune-types/:code/chat', authenticateAdmin, async (req, res) => {
  try {
    const db = global.db;
    const { code } = req.params;
    const { message, apiKey, apiEndpoint, model } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'message required' });
    }

    // Get fortune type details
    const [fortuneTypes] = await db.execute(
      'SELECT * FROM fortune_types WHERE code = ?',
      [code]
    );

    if (fortuneTypes.length === 0) {
      return res.status(404).json({ error: 'Fortune type not found' });
    }

    const fortuneType = fortuneTypes[0];
    const promptTemplate = fortuneType.prompt_template || `你是财神${fortuneType.name}，${fortuneType.title}。${fortuneType.personality || '性格温和但有时也会捉弄人。'}回复要简短有趣，每次回复不超过50字。`;

    // Get LLM settings (from request or database)
    const llmApiKey = apiKey || process.env.LLM_API_KEY;
    const llmEndpoint = apiEndpoint || process.env.LLM_API_ENDPOINT || 'https://api.moonshot.cn/v1/chat/completions';
    const llmModel = model || process.env.LLM_MODEL || 'moonshot-v1-8k';

    if (!llmApiKey) {
      return res.status(400).json({ error: 'API key required' });
    }

    // Call LLM API
    const fullPrompt = `${promptTemplate}\n\n用户: ${message}\n财神:`;

    const response = await fetch(llmEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${llmApiKey}`
      },
      body: JSON.stringify({
        model: llmModel,
        messages: [{ role: 'user', content: fullPrompt }],
        max_tokens: 200,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('LLM API error:', errorText);
      return res.status(500).json({ error: 'LLM API call failed' });
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || fortuneType.catchphrase || '善哉善哉';

    res.json({
      success: true,
      reply,
      fortune_type: {
        code: fortuneType.code,
        name: fortuneType.name
      }
    });
  } catch (err) {
    console.error('Test chat error:', err);
    res.status(500).json({ error: 'Failed to test chat' });
  }
});

// Get system stats (admin only)
router.get('/stats', authenticateAdmin, async (req, res) => {
  try {
    const db = global.db;

    // Count users
    const [userCount] = await db.execute('SELECT COUNT(*) as count FROM users');

    // Count fortunes
    const [fortuneCount] = await db.execute('SELECT COUNT(*) as count FROM fortunes');

    // Count messages
    const [messageCount] = await db.execute('SELECT COUNT(*) as count FROM messages');

    // Count diaries
    const [diaryCount] = await db.execute('SELECT COUNT(*) as count FROM diaries');

    // Get prompt template
    const [promptSetting] = await db.execute(
      'SELECT setting_value FROM admin_settings WHERE setting_key = ?',
      ['prompt_template']
    );

    res.json({
      stats: {
        users: userCount[0].count,
        fortunes: fortuneCount[0].count,
        messages: messageCount[0].count,
        diaries: diaryCount[0].count
      },
      promptTemplate: promptSetting[0]?.setting_value || ''
    });
  } catch (err) {
    console.error('Get stats error:', err);
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

module.exports = router;