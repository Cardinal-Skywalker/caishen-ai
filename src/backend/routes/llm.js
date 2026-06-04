/**
 * LLM API Settings Routes
 * User can save/update their LLM API configuration
 * Default API used when no user config set
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');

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

// Get current user's LLM settings
router.get('/', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const userId = req.userId;

    const [settings] = await db.execute(
      'SELECT id, provider, api_endpoint, model, temperature, max_tokens, is_active, created_at, updated_at FROM llm_settings WHERE user_id = ?',
      [userId]
    );

    if (settings.length === 0) {
      // Return default settings
      return res.json({
        hasCustomConfig: false,
        provider: 'custom',
        apiEndpoint: process.env.LLM_API_ENDPOINT || 'https://api.example.com/v1/chat',
        model: process.env.LLM_MODEL || 'gpt-3.5-turbo',
        temperature: parseFloat(process.env.LLM_TEMPERATURE) || 0.7,
        maxTokens: parseInt(process.env.LLM_MAX_TOKENS) || 500,
        isActive: false
      });
    }

    const config = settings[0];
    res.json({
      hasCustomConfig: true,
      id: config.id,
      provider: config.provider,
      apiEndpoint: config.api_endpoint,
      model: config.model,
      temperature: parseFloat(config.temperature),
      maxTokens: config.max_tokens,
      isActive: !!config.is_active
    });
  } catch (err) {
    console.error('LLM settings get error:', err);
    res.status(500).json({ error: 'Failed to get LLM settings' });
  }
});

// Save/update user's LLM settings
router.post('/', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const userId = req.userId;
    const { provider, apiEndpoint, apiKey, model, temperature, maxTokens, isActive } = req.body;

    // Validate required fields
    if (!provider || !apiEndpoint) {
      return res.status(400).json({ error: 'Provider and apiEndpoint required' });
    }

    // Use REPLACE INTO for upsert (deletes existing and inserts new)
    await db.execute(
      `DELETE FROM llm_settings WHERE user_id = ?`,
      [userId]
    );

    await db.execute(
      `INSERT INTO llm_settings (user_id, provider, api_endpoint, api_key, model, temperature, max_tokens, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, provider, apiEndpoint, apiKey || '', model || '', temperature || 0.7, maxTokens || 500, isActive ? 1 : 0]
    );

    res.json({
      success: true,
      message: 'LLM settings saved',
      provider,
      apiEndpoint
    });
  } catch (err) {
    console.error('LLM settings save error:', err);
    res.status(500).json({ error: 'Failed to save LLM settings' });
  }
});

// Delete user's LLM settings (revert to default)
router.delete('/', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const userId = req.userId;

    await db.execute(
      'DELETE FROM llm_settings WHERE user_id = ?',
      [userId]
    );

    res.json({
      success: true,
      message: 'LLM settings deleted, using defaults'
    });
  } catch (err) {
    console.error('LLM settings delete error:', err);
    res.status(500).json({ error: 'Failed to delete LLM settings' });
  }
});

// Activate user's LLM settings
router.post('/activate', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const userId = req.userId;

    const [result] = await db.execute(
      'UPDATE llm_settings SET is_active = 1, updated_at = NOW() WHERE user_id = ?',
      [userId]
    );

    res.json({ success: true, message: 'LLM settings activated' });
  } catch (err) {
    console.error('LLM activate error:', err);
    res.status(500).json({ error: 'Failed to activate LLM settings' });
  }
});

// Deactivate user's LLM settings (use default)
router.post('/deactivate', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const userId = req.userId;

    await db.execute(
      'UPDATE llm_settings SET is_active = 0, updated_at = NOW() WHERE user_id = ?',
      [userId]
    );

    res.json({ success: true, message: 'Using default LLM settings' });
  } catch (err) {
    console.error('LLM deactivate error:', err);
    res.status(500).json({ error: 'Failed to deactivate LLM settings' });
  }
});

module.exports = router;

// Test API endpoint
router.post('/test', async (req, res) => {
  try {
    const { provider, apiEndpoint, apiKey, model, temperature, maxTokens } = req.body;

    // For Moonshot: if base_url provided, append /chat/completions
    let endpoint = apiEndpoint || process.env.LLM_API_ENDPOINT || 'https://api.deepseek.com/v1/chat/completions';
    if (!endpoint.includes('/chat/completions')) {
      endpoint = endpoint.endsWith('/v1') ? endpoint + '/chat/completions' : endpoint + '/v1/chat/completions';
    }

    const key = apiKey || process.env.LLM_API_KEY || '';
    const modelName = model || process.env.LLM_MODEL || 'deepseek-chat';

    console.log('Testing LLM:', { endpoint, modelName });

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + key
      },
      body: JSON.stringify({
        model: modelName,
        messages: [{ role: 'user', content: '你好，请用一句话回复测试是否成功。' }],
        temperature: temperature || 0.7,
        max_tokens: maxTokens || 500
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      return res.json({ success: false, error: 'API请求失败: ' + response.status + ' - ' + errorText });
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || '无回复';

    res.json({ success: true, reply: reply });
  } catch (err) {
    console.error('LLM test error:', err);
    res.json({ success: false, error: err.message });
  }
});