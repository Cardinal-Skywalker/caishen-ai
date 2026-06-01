/**
 * Relationship Level System - Level calculation and unlocks
 *
 * 8 Relationship Levels:
 * - Stranger: 0-100 Intimacy
 * - Acquaintance: 100-300 Intimacy
 * - Friend: 300-600 Intimacy
 * - Confidant: 600-1000 Intimacy
 * - Partner: 1000-1500 Intimacy
 * - Cultivator: 1500-2200 Intimacy
 * - Lord: 2200-3000 Intimacy
 * - Ultimate: 3000+ Intimacy
 *
 * Unlocks: dialogue styles, expressions, forms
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

// Relationship level definitions
const RELATIONSHIP_LEVELS = [
  { level: 1, name: 'Stranger', min_intimacy: 0, max_intimacy: 100 },
  { level: 2, name: 'Acquaintance', min_intimacy: 100, max_intimacy: 300 },
  { level: 3, name: 'Friend', min_intimacy: 300, max_intimacy: 600 },
  { level: 4, name: 'Confidant', min_intimacy: 600, max_intimacy: 1000 },
  { level: 5, name: 'Partner', min_intimacy: 1000, max_intimacy: 1500 },
  { level: 6, name: 'Cultivator', min_intimacy: 1500, max_intimacy: 2200 },
  { level: 7, name: 'Lord', min_intimacy: 2200, max_intimacy: 3000 },
  { level: 8, name: 'Ultimate', min_intimacy: 3000, max_intimacy: null }
];

// Unlock features based on level
const LEVEL_UNLOCKS = {
  1: {
    dialogue_styles: ['formal'],
    expressions: ['neutral', 'slight_smile'],
    forms: ['Mr./Ms.']
  },
  2: {
    dialogue_styles: ['formal', 'casual'],
    expressions: ['neutral', 'slight_smile', 'happy'],
    forms: ['Mr./Ms.', 'friend_name']
  },
  3: {
    dialogue_styles: ['formal', 'casual', 'intimate'],
    expressions: ['neutral', 'slight_smile', 'happy', 'excited'],
    forms: ['Mr./Ms.', 'friend_name', 'nickname']
  },
  4: {
    dialogue_styles: ['formal', 'casual', 'intimate', 'close'],
    expressions: ['neutral', 'slight_smile', 'happy', 'excited', 'playful'],
    forms: ['Mr./Ms.', 'friend_name', 'nickname', 'little_name']
  },
  5: {
    dialogue_styles: ['formal', 'casual', 'intimate', 'close', 'sweet'],
    expressions: ['neutral', 'slight_smile', 'happy', 'excited', 'playful', 'loving'],
    forms: ['Mr./Ms.', 'friend_name', 'nickname', 'little_name', 'baby']
  },
  6: {
    dialogue_styles: ['formal', 'casual', 'intimate', 'close', 'sweet'],
    expressions: ['neutral', 'slight_smile', 'happy', 'excited', 'playful', 'loving', 'passionate'],
    forms: ['Mr./Ms.', 'friend_name', 'nickname', 'little_name', 'baby', 'beloved']
  },
  7: {
    dialogue_styles: ['formal', 'casual', 'intimate', 'close', 'sweet'],
    expressions: ['neutral', 'slight_smile', 'happy', 'excited', 'playful', 'loving', 'passionate', 'devoted'],
    forms: ['Mr./Ms.', 'friend_name', 'nickname', 'little_name', 'baby', 'beloved', 'soulmate']
  },
  8: {
    dialogue_styles: ['formal', 'casual', 'intimate', 'close', 'sweet'],
    expressions: ['neutral', 'slight_smile', 'happy', 'excited', 'playful', 'loving', 'passionate', 'devoted', 'eternal'],
    forms: ['Mr./Ms.', 'friend_name', 'nickname', 'little_name', 'baby', 'beloved', 'soulmate', 'eternal_one']
  }
};

// Calculate level from intimacy
const calculateLevel = (intimacy) => {
  for (let i = RELATIONSHIP_LEVELS.length - 1; i >= 0; i--) {
    if (intimacy >= RELATIONSHIP_LEVELS[i].min_intimacy) {
      return RELATIONSHIP_LEVELS[i];
    }
  }
  return RELATIONSHIP_LEVELS[0];
};

// Get progress to next level
const getProgressToNextLevel = (currentLevel, intimacy) => {
  if (!currentLevel.max_intimacy) {
    // Already at max level
    return { current: intimacy, target: intimacy, percent: 100 };
  }

  const target = currentLevel.max_intimacy;
  const min = currentLevel.min_intimacy;
  const current = intimacy - min;
  const range = target - min;
  const percent = Math.min(100, Math.round((current / range) * 100));

  return {
    current: intimacy,
    target: target,
    percent: percent
  };
};

// Get relationship info
router.get('/', authenticate, async (req, res) => {
  try {
    const db = global.db;

    // Get fortune
    const [fortunes] = await db.execute(
      'SELECT * FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortune = fortunes[0];
    const intimacy = fortune.intimacy_value;

    // Get current level
    const currentLevel = calculateLevel(intimacy);
    const progress = getProgressToNextLevel(currentLevel, intimacy);

    // Get next level info
    const currentIndex = RELATIONSHIP_LEVELS.findIndex(l => l.level === currentLevel.level);
    const nextLevel = currentIndex < RELATIONSHIP_LEVELS.length - 1
      ? RELATIONSHIP_LEVELS[currentIndex + 1]
      : null;

    // Get unlocked features
    const unlocks = LEVEL_UNLOCKS[currentLevel.level] || LEVEL_UNLOCKS[1];

    res.json({
      intimacy: intimacy,
      relationship_level: currentLevel.level,
      relationship_name: currentLevel.name,
      progress_to_next: progress,
      next_level: nextLevel
        ? {
          level: nextLevel.level,
          name: nextLevel.name,
          min_intimacy: nextLevel.min_intimacy
        }
        : null,
      unlocks: unlocks,
      all_levels: RELATIONSHIP_LEVELS.map(l => ({
        level: l.level,
        name: l.name,
        min_intimacy: l.min_intimacy,
        max_intimacy: l.max_intimacy
      }))
    });
  } catch (err) {
    console.error('Relationship get error:', err);
    res.status(500).json({ error: 'Failed to get relationship info' });
  }
});

// Increase intimacy (called after interactions)
router.post('/increase', authenticate, async (req, res) => {
  try {
    const { intimacy_change } = req.body;
    const db = global.db;

    // Get fortune
    const [fortunes] = await db.execute(
      'SELECT * FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortune = fortunes[0];
    const oldIntimacy = fortune.intimacy_value;
    const oldLevel = calculateLevel(oldIntimacy);

    // Calculate new intimacy (max 10000 for Ultimate)
    const change = intimacy_change || 0;
    const newIntimacy = Math.min(10000, Math.max(0, oldIntimacy + change));
    const newLevel = calculateLevel(newIntimacy);

    // Update fortune
    await db.execute(
      'UPDATE fortunes SET intimacy_value = ? WHERE id = ?',
      [newIntimacy, fortune.id]
    );

    // Record interaction
    await db.execute(
      `INSERT INTO interactions (fortune_id, interaction_type, mood_change, energy_change, intimacy_change)
       VALUES (?, ?, 0, 0, ?)`,
      [fortune.id, 'intimacy_increase', change]
    );

    const levelUpgraded = newLevel.level > oldLevel.level;

    res.json({
      old_intimacy: oldIntimacy,
      new_intimacy: newIntimacy,
      intimacy_change: change,
      old_level: oldLevel.level,
      new_level: newLevel.level,
      level_upgraded: levelUpgraded,
      new_level_name: newLevel.name,
      unlocks: levelUpgraded ? LEVEL_UNLOCKS[newLevel.level] : null
    });
  } catch (err) {
    console.error('Relationship increase error:', err);
    res.status(500).json({ error: 'Failed to increase intimacy' });
  }
});

// Decrease intimacy (called after negative interactions)
router.post('/decrease', authenticate, async (req, res) => {
  try {
    const { intimacy_change } = req.body;
    const db = global.db;

    // Get fortune
    const [fortunes] = await db.execute(
      'SELECT * FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortune = fortunes[0];
    const oldIntimacy = fortune.intimacy_value;
    const oldLevel = calculateLevel(oldIntimacy);

    // Calculate new intimacy (minimum 0)
    const change = Math.abs(intimacy_change) || 0;
    const newIntimacy = Math.max(0, oldIntimacy - change);
    const newLevel = calculateLevel(newIntimacy);

    // Update fortune
    await db.execute(
      'UPDATE fortunes SET intimacy_value = ? WHERE id = ?',
      [newIntimacy, fortune.id]
    );

    // Record interaction
    await db.execute(
      `INSERT INTO interactions (fortune_id, interaction_type, mood_change, energy_change, intimacy_change)
       VALUES (?, ?, 0, 0, ?)`,
      [fortune.id, 'intimacy_decrease', -change]
    );

    const levelDowngraded = newLevel.level < oldLevel.level;

    res.json({
      old_intimacy: oldIntimacy,
      new_intimacy: newIntimacy,
      intimacy_change: -change,
      old_level: oldLevel.level,
      new_level: newLevel.level,
      level_downgraded: levelDowngraded,
      new_level_name: newLevel.name,
      lost_unlocks: levelDowngraded ? LEVEL_UNLOCKS[newLevel.level] : null
    });
  } catch (err) {
    console.error('Relationship decrease error:', err);
    res.status(500).json({ error: 'Failed to decrease intimacy' });
  }
});

// Manual intimacy update (for testing or admin)
router.post('/update', authenticate, async (req, res) => {
  try {
    const { intimacy_value } = req.body;
    const db = global.db;

    // Get fortune
    const [fortunes] = await db.execute(
      'SELECT * FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortune = fortunes[0];
    const oldIntimacy = fortune.intimacy_value;

    if (intimacy_value !== undefined) {
      const newIntimacy = Math.min(10000, Math.max(0, intimacy_value));
      const oldLevel = calculateLevel(oldIntimacy);
      const newLevel = calculateLevel(newIntimacy);

      await db.execute(
        'UPDATE fortunes SET intimacy_value = ? WHERE id = ?',
        [newIntimacy, fortune.id]
      );

      res.json({
        old_intimacy: oldIntimacy,
        new_intimacy: newIntimacy,
        old_level: oldLevel.level,
        new_level: newLevel.level,
        level_changed: oldLevel.level !== newLevel.level,
        new_level_name: newLevel.name
      });
    } else {
      res.json({
        intimacy: oldIntimacy,
        level: calculateLevel(oldIntimacy).level,
        level_name: calculateLevel(oldIntimacy).name
      });
    }
  } catch (err) {
    console.error('Relationship update error:', err);
    res.status(500).json({ error: 'Failed to update intimacy' });
  }
});

module.exports = router;