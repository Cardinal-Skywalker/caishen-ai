/**
 * Character Routes - Personality drift and character evolution
 *
 * Logic:
 * - Seriousness/Affinity/Fortune Rating (三围) values
 * - Behavior-based drift:
 *   - respectful: seriousness +0.5, affinity +0.2
 *   - casual: seriousness -0.5, affinity +0.3
 *   - financial_consult: fortune_rating +0.5
 *   - emotional_vent: affinity +0.5, fortune_rating -0.3
 * - Long-term accumulation over interactions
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

// Clamp value between 0 and 100
const clampValue = (value) => Math.max(0, Math.min(100, value));

// Get current personality state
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

    // Get or create character record
    let [characters] = await db.execute(
      'SELECT * FROM characters WHERE fortune_id = ?',
      [fortune.id]
    );

    let character;
    if (characters.length === 0) {
      // Create character record if not exists
      await db.execute(
        `INSERT INTO characters (fortune_id, seriousness, affinity, fortune_rating, catchphrase)
         VALUES (?, 80.0, 20.0, 50.0, ?)`,
        [fortune.id, '财源广进, 福气满满!']
      );

      [characters] = await db.execute(
        'SELECT * FROM characters WHERE fortune_id = ?',
        [fortune.id]
      );
    }

    character = characters[0];

    // Get recent character drifts
    const [drifts] = await db.execute(
      `SELECT * FROM character_drifts
       WHERE fortune_id = ?
       ORDER BY created_at DESC
       LIMIT 20`,
      [fortune.id]
    );

    res.json({
      seriousness: parseFloat(character.seriousness),
      affinity: parseFloat(character.affinity),
      fortune_rating: parseFloat(character.fortune_rating),
      catchphrase: character.catchphrase,
      last_updated: character.last_updated,
      recent_drifts: drifts.slice(0, 10).map(d => ({
        type: d.drift_type,
        seriousness_change: d.seriousness_change,
        affinity_change: d.affinity_change,
        fortune_rating_change: d.fortune_rating_change,
        created_at: d.created_at
      }))
    });
  } catch (err) {
    console.error('Character get error:', err);
    res.status(500).json({ error: 'Failed to get character state' });
  }
});

// Record an interaction and update personality based on behavior type
router.post('/interact', authenticate, async (req, res) => {
  try {
    const { interaction_type } = req.body;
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

    // Get character record
    let [characters] = await db.execute(
      'SELECT * FROM characters WHERE fortune_id = ?',
      [fortune.id]
    );

    let character;
    if (characters.length === 0) {
      // Create character record if not exists
      await db.execute(
        `INSERT INTO characters (fortune_id, seriousness, affinity, fortune_rating, catchphrase)
         VALUES (?, 80.0, 20.0, 50.0, ?)`,
        [fortune.id, '财源广进, 福气满满!']
      );

      [characters] = await db.execute(
        'SELECT * FROM characters WHERE fortune_id = ?',
        [fortune.id]
      );
    }

    character = characters[0];

    // Determine personality changes based on interaction type
    let seriousnessChange = 0;
    let affinityChange = 0;
    let fortuneRatingChange = 0;

    switch (interaction_type) {
      case 'respectful':
        // Respectful: +0.5 seriousness, +0.2 affinity
        seriousnessChange = 0.5;
        affinityChange = 0.2;
        break;
      case 'casual':
        // Casual: -0.5 seriousness, +0.3 affinity
        seriousnessChange = -0.5;
        affinityChange = 0.3;
        break;
      case 'financial_consult':
        // Financial consultation: +0.5 fortune rating
        fortuneRatingChange = 0.5;
        break;
      case 'emotional_vent':
        // Emotional venting: -0.3 fortune, +0.5 affinity
        fortuneRatingChange = -0.3;
        affinityChange = 0.5;
        break;
      case 'gift':
        // Gift given: +0.3 affinity
        affinityChange = 0.3;
        break;
      case 'serious_topic':
        // Serious topic discussion: +0.4 seriousness
        seriousnessChange = 0.4;
        break;
      case 'joke':
        // Joking: +0.2 affinity, -0.2 seriousness
        affinityChange = 0.2;
        seriousnessChange = -0.2;
        break;
      case 'neglect':
        // Neglect: -0.3 affinity
        affinityChange = -0.3;
        break;
      case 'scold':
        // Scolded: -0.5 affinity, +0.2 seriousness
        affinityChange = -0.5;
        seriousnessChange = 0.2;
        break;
      case 'praise':
        // Praised: +0.4 affinity
        affinityChange = 0.4;
        break;
      case 'ask_fortune':
        // Asked about fortune: +0.3 fortune rating
        fortuneRatingChange = 0.3;
        break;
      default:
        // No change for unknown types
        break;
    }

    // Insert character drift record
    if (seriousnessChange !== 0 || affinityChange !== 0 || fortuneRatingChange !== 0) {
      await db.execute(
        `INSERT INTO character_drifts (fortune_id, drift_type, seriousness_change, affinity_change, fortune_rating_change)
         VALUES (?, ?, ?, ?, ?)`,
        [
          fortune.id,
          interaction_type,
          seriousnessChange,
          affinityChange,
          fortuneRatingChange
        ]
      );

      // Update character values
      const currentSeriousness = parseFloat(character.seriousness);
      const currentAffinity = parseFloat(character.affinity);
      const currentFortuneRating = parseFloat(character.fortune_rating);

      const newSeriousness = clampValue(currentSeriousness + seriousnessChange);
      const newAffinity = clampValue(currentAffinity + affinityChange);
      const newFortuneRating = clampValue(currentFortuneRating + fortuneRatingChange);

      await db.execute(
        `UPDATE characters
         SET seriousness = ?, affinity = ?, fortune_rating = ?, last_updated = NOW()
         WHERE id = ?`,
        [newSeriousness, newAffinity, newFortuneRating, character.id]
      );

      res.json({
        message: 'Character updated',
        interaction_type: interaction_type,
        changes: {
          seriousness: seriousnessChange,
          affinity: affinityChange,
          fortune_rating: fortuneRatingChange
        },
        new_values: {
          seriousness: newSeriousness,
          affinity: newAffinity,
          fortune_rating: newFortuneRating
        }
      });
    } else {
      res.json({
        message: 'No personality change for this interaction type',
        interaction_type: interaction_type,
        changes: {
          seriousness: 0,
          affinity: 0,
          fortune_rating: 0
        },
        current_values: {
          seriousness: parseFloat(character.seriousness),
          affinity: parseFloat(character.affinity),
          fortune_rating: parseFloat(character.fortune_rating)
        }
      });
    }
  } catch (err) {
    console.error('Character interact error:', err);
    res.status(500).json({ error: 'Failed to update character' });
  }
});

// Get personality history
router.get('/history', authenticate, async (req, res) => {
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

    // Get character drifts
    const [drifts] = await db.execute(
      `SELECT * FROM character_drifts
       WHERE fortune_id = ?
       ORDER BY created_at DESC
       LIMIT 50`,
      [fortune.id]
    );

    res.json({
      history: drifts.map(d => ({
        type: d.drift_type,
        seriousness_change: d.seriousness_change,
        affinity_change: d.affinity_change,
        fortune_rating_change: d.fortune_rating_change,
        created_at: d.created_at
      }))
    });
  } catch (err) {
    console.error('Character history error:', err);
    res.status(500).json({ error: 'Failed to get character history' });
  }
});

module.exports = router;