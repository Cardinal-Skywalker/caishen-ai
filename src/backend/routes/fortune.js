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
    
    res.json({ fortune: fortunes[0] });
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