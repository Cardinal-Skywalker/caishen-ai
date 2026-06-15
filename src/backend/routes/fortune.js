/**
 * Fortune Routes - Get/Update fortune status
 */

const express = require('express');
const router = express.Router();

// Middleware to verify token
const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ error: 'No token' });
    }
    
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Get fortune status
router.get('/status', authenticate, async (req, res) => {
  try {
    const db = global.db;

    const [fortunes] = await db.execute(
      `SELECT f.*, c.seriousness, c.affinity, c.fortune_rating, c.catchphrase
       FROM fortunes f
       LEFT JOIN characters c ON c.fortune_id = f.id
       WHERE f.user_id = ?`,
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortune = fortunes[0];

    // Get fortune type info for avatar_emoji
    // Map based on fortune_code as fallback
    const emojiMap = {
      'zhaogongming': { emoji: '🧧', name: '赵公明', title: '正财神' },
      'bigan': { emoji: '👴', name: '比干', title: '文财神' },
      'guanyu': { emoji: '⚔️', name: '关羽', title: '武财神' },
      'chairong': { emoji: '👑', name: '柴荣', title: '柴王爷' },
      'wanghai': { emoji: '📈', name: '王亥', title: '商祖' }
    };
    const mapped = emojiMap[fortune.fortune_code];
    if (mapped) {
      fortune.avatar_emoji = mapped.emoji;
      fortune.ft_name = mapped.name;
      fortune.ft_title = mapped.title;
    }

    res.json({ fortune: fortune });
  } catch (err) {
    console.error('Status error:', err);
    res.status(500).json({ error: 'Failed to get status' });
  }
});

// Update fortune status
router.put('/update', authenticate, async (req, res) => {
  try {
    const { mood_value, energy_value, intimacy_value, coin_balance } = req.body;
    const db = global.db;
    
    const updates = [];
    const values = [];
    
    if (mood_value !== undefined) {
      updates.push('mood_value = ?');
      values.push(Math.max(0, Math.min(100, mood_value)));
    }
    if (energy_value !== undefined) {
      updates.push('energy_value = ?');
      values.push(Math.max(0, Math.min(100, energy_value)));
    }
    if (intimacy_value !== undefined) {
      updates.push('intimacy_value = ?');
      values.push(Math.max(0, intimacy_value));
    }
    if (coin_balance !== undefined) {
      updates.push('coin_balance = ?');
      values.push(Math.max(0, coin_balance));
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }
    
    values.push(req.userId);
    
    await db.execute(
      `UPDATE fortunes SET ${updates.join(', ')}, updated_at = NOW() WHERE user_id = ?`,
      values
    );
    
    res.json({ message: 'Updated successfully' });
  } catch (err) {
    console.error('Update error:', err);
    res.status(500).json({ error: 'Failed to update' });
  }
});

// Record interaction
router.post('/interact', authenticate, async (req, res) => {
  try {
    const { interaction_type, details } = req.body;
    const db = global.db;
    
    // Get fortune
    const [fortunes] = await db.execute(
      'SELECT id, mood_value, energy_value, intimacy_value, coin_balance FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    const fortune = fortunes[0];
    
    // Calculate effects based on interaction type
    const effects = {
      'chat': { mood: 10, energy: -5, intimacy: 5, coins: 0 },
      'feed': { mood: 15, energy: 10, intimacy: 3, coins: 0 },
      'tap_head': { mood: 5, energy: 0, intimacy: 3, coins: 0 },
      'tap_face': { mood: 8, energy: 0, intimacy: 5, coins: 0 },
      'tap_body': { mood: 5, energy: 0, intimacy: 3, coins: 0 },
      'complete_task': { mood: 15, energy: 0, intimacy: 10, coins: 30 },
      'give_gift': { mood: 25, energy: 0, intimacy: 15, coins: 0 },
      'daily_checkin': { mood: 5, energy: 5, intimacy: 2, coins: 20 }
    };
    
    const effect = effects[interaction_type] || { mood: 0, energy: 0, intimacy: 0, coins: 0 };
    
    // Record interaction
    await db.execute(
      `INSERT INTO interactions (fortune_id, interaction_type, mood_change, energy_change, intimacy_change, coin_change, details)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [fortune.id, interaction_type, effect.mood, effect.energy, effect.intimacy, effect.coins, JSON.stringify(details)]
    );
    
    // Update fortune
    await db.execute(
      `UPDATE fortunes SET 
       mood_value = LEAST(100, GREATEST(0, mood_value + ?)),
       energy_value = LEAST(100, GREATEST(0, energy_value + ?)),
       intimacy_value = intimacy_value + ?,
       coin_balance = coin_balance + ?,
       last_interaction_at = NOW()
       WHERE id = ?`,
      [effect.mood, effect.energy, effect.intimacy, effect.coins, fortune.id]
    );
    
    // Update character (seriousness/affinity drift)
    if (interaction_type === 'chat') {
      await db.execute(
        `UPDATE characters SET 
         affinity = LEAST(100, GREATEST(0, affinity + 0.3)),
         last_updated = NOW()
         WHERE fortune_id = ?`,
        [fortune.id]
      );
    }
    
    res.json({
      message: 'Interaction recorded',
      effects: effect
    });
  } catch (err) {
    console.error('Interact error:', err);
    res.status(500).json({ error: 'Failed to record interaction' });
  }
});

// Select fortune type
router.post('/select', authenticate, async (req, res) => {
  try {
    const { fortuneTypeId } = req.body;
    const db = global.db;

    if (!fortuneTypeId) {
      return res.status(400).json({ error: 'fortuneTypeId is required' });
    }

    // Get fortune type info
    const [types] = await db.execute(
      'SELECT * FROM fortune_types WHERE id = ?',
      [fortuneTypeId]
    );

    if (types.length === 0) {
      return res.status(404).json({ error: 'Fortune type not found' });
    }

    const fortuneType = types[0];

    // Check if user already has a fortune
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length > 0) {
      // Update existing fortune
      await db.execute(
        `UPDATE fortunes SET
         fortune_name = ?,
         fortune_title = ?,
         fortune_type_id = ?,
         fortune_code = ?,
         updated_at = NOW()
         WHERE user_id = ?`,
        [fortuneType.name, fortuneType.title, fortuneTypeId, fortuneType.code, req.userId]
      );

      // Also update character table
      await db.execute(
        `UPDATE characters c
         JOIN fortunes f ON f.id = c.fortune_id
         SET c.catchphrase = ?
         WHERE f.user_id = ?`,
        [fortuneType.catchphrase, req.userId]
      );

      res.json({
        success: true,
        message: `已选择 ${fortuneType.name}`,
        fortune: {
          name: fortuneType.name,
          title: fortuneType.title,
          code: fortuneType.code
        }
      });
    } else {
      // Per-fortune initial mood/energy based on personality
      const initialValues = {
        zhaogongming: { mood: 80, energy: 100 }, // 正财神 - 威严尊贵
        bigan:        { mood: 60, energy: 70 },  // 文财神 - 沉稳内敛
        guanyu:       { mood: 50, energy: 90 },  // 武财神 - 严肃刚毅
        chairong:     { mood: 70, energy: 85 },  // 柴王爷 - 帝王稳重
        wanghai:      { mood: 75, energy: 95 }   // 商祖 - 精明活力
      };
      const init = initialValues[fortuneType.code] || { mood: 60, energy: 100 };

      // Create new fortune
      const [result] = await db.execute(
        `INSERT INTO fortunes (user_id, fortune_name, fortune_title, fortune_type_id, fortune_code, mood_value, energy_value, intimacy_value, coin_balance, evolution_stage)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 200, 1)`,
        [req.userId, fortuneType.name, fortuneType.title, fortuneTypeId, fortuneType.code, init.mood, init.energy]
      );

      // Create character record
      await db.execute(
        `INSERT INTO characters (fortune_id, seriousness, affinity, fortune_rating, catchphrase)
         VALUES (?, 80.0, 20.0, 50.0, ?)`,
        [result.insertId, fortuneType.catchphrase]
      );

      res.json({
        success: true,
        message: `已选择 ${fortuneType.name} 作为你的守护财神`,
        fortune: {
          id: result.insertId,
          name: fortuneType.name,
          title: fortuneType.title,
          code: fortuneType.code,
          initial_mood: init.mood,
          initial_energy: init.energy
        }
      });
    }
  } catch (err) {
    console.error('Select error:', err);
    res.status(500).json({ error: 'Failed to select fortune' });
  }
});

// Daily check-in
router.post('/checkin', authenticate, async (req, res) => {
  try {
    const db = global.db;

    // Get fortune
    const [fortunes] = await db.execute(
      'SELECT id, last_checkin_at, coin_balance FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortune = fortunes[0];
    const lastCheckin = fortune.last_checkin_at;
    const now = new Date();

    // Check if already checked in today
    if (lastCheckin) {
      const lastCheckinDate = new Date(lastCheckin);
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const lastDate = new Date(lastCheckinDate.getFullYear(), lastCheckinDate.getMonth(), lastCheckinDate.getDate());

      if (lastDate.getTime() >= today.getTime()) {
        return res.status(400).json({ success: false, error: 'ALREADY_CHECKED_IN', message: '今日已签到' });
      }
    }

    // Award coins for check-in
    const checkinReward = 20;
    await db.execute(
      'UPDATE fortunes SET coin_balance = coin_balance + ?, last_checkin_at = NOW() WHERE id = ?',
      [checkinReward, fortune.id]
    );

    // Record interaction
    await db.execute(
      `INSERT INTO interactions (fortune_id, interaction_type, mood_change, energy_change, intimacy_change, coin_change)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [fortune.id, 'daily_checkin', 5, 5, 2, checkinReward]
    );

    res.json({
      success: true,
      message: '签到成功！',
      reward: {
        coins: checkinReward,
        mood: 5,
        energy: 5,
        intimacy: 2
      },
      coinBalance: fortune.coin_balance + checkinReward
    });
  } catch (err) {
    console.error('Checkin error:', err);
    res.status(500).json({ error: 'Check-in failed' });
  }
});

module.exports = router;