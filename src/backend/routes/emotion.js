/**
 * Emotion Routes - Mood calculation and emotion state management
 *
 * Logic:
 * - Event-based changes: +10-20 for chat, +15 for task, +20-40 for gift
 * - Hourly decay: -1/hour
 * - Long absence penalty: -30 at 24h, -50 at 72h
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

// Calculate mood decay based on hours since last interaction
const calculateHourlyDecay = (lastInteractionAt) => {
  if (!lastInteractionAt) return 0;

  const now = new Date();
  const lastInteraction = new Date(lastInteractionAt);
  const hoursPassed = Math.floor((now - lastInteraction) / (1000 * 60 * 60));

  // -1 per hour, max decay -12 (minimum 12 hours)
  const decay = Math.min(12, Math.max(0, hoursPassed));
  return -decay;
};

// Calculate long absence penalty
const calculateAbsencePenalty = (lastInteractionAt) => {
  if (!lastInteractionAt) return 0;

  const now = new Date();
  const lastInteraction = new Date(lastInteractionAt);
  const hoursPassed = Math.floor((now - lastInteraction) / (1000 * 60 * 60));

  // -30 at 24h, -50 at 72h
  if (hoursPassed >= 72) return -50;
  if (hoursPassed >= 24) return -30;
  return 0;
};

// Classify mood state
const classifyMood = (moodValue) => {
  if (moodValue >= 90) return 'elated';
  if (moodValue >= 75) return 'happy';
  if (moodValue >= 50) return 'neutral';
  if (moodValue >= 30) return 'sad';
  return 'angry';
};

// Get current emotion state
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

    // Get recent interactions
    const [recentInteractions] = await db.execute(
      `SELECT * FROM interactions
       WHERE fortune_id = ?
       ORDER BY created_at DESC
       LIMIT 20`,
      [fortune.id]
    );

    // Calculate mood adjustments
    let moodChange = 0;
    let energyChange = 0;
    let intimacyChange = 0;

    // Apply hourly decay
    const hourlyDecay = calculateHourlyDecay(fortune.last_interaction_at);
    moodChange += hourlyDecay;

    // Apply absence penalty
    const absencePenalty = calculateAbsencePenalty(fortune.last_interaction_at);
    moodChange += absencePenalty;

    // Apply recent event-based mood changes
    for (const interaction of recentInteractions) {
      // Only consider interactions from the last hour
      const interactionTime = new Date(interaction.created_at);
      const hoursAgo = (new Date() - interactionTime) / (1000 * 60 * 60);
      if (hoursAgo <= 1) {
        moodChange += interaction.mood_change || 0;
        energyChange += interaction.energy_change || 0;
        intimacyChange += interaction.intimacy_change || 0;
      }
    }

    // Calculate final mood
    let currentMood = fortune.mood_value + moodChange;
    currentMood = Math.max(0, Math.min(100, currentMood));

    // Determine mood state
    const moodState = classifyMood(currentMood);

    // Get last interaction info
    const lastInteraction = recentInteractions.length > 0 ? {
      type: recentInteractions[0].interaction_type,
      at: recentInteractions[0].created_at,
      moodChange: recentInteractions[0].mood_change
    } : null;

    res.json({
      current_mood: currentMood,
      mood_value: fortune.mood_value,
      mood_state: moodState,
      mood_change: moodChange,
      energy: fortune.energy_value,
      intimacy: fortune.intimacy_value,
      last_interaction: fortune.last_interaction_at,
      hours_since_interaction: fortune.last_interaction_at
        ? Math.floor((new Date() - new Date(fortune.last_interaction_at)) / (1000 * 60 * 60))
        : null,
      recent_events: recentInteractions.slice(0, 5).map(i => ({
        type: i.interaction_type,
        mood_change: i.mood_change,
        energy_change: i.energy_change,
        intimacy_change: i.intimacy_change,
        created_at: i.created_at
      }))
    });
  } catch (err) {
    console.error('Emotion get error:', err);
    res.status(500).json({ error: 'Failed to get emotion state' });
  }
});

// Record an interaction and update mood based on event type
router.post('/interact', authenticate, async (req, res) => {
  try {
    const { interaction_type, mood_change = 0, energy_change = 0, intimacy_change = 0, details = {} } = req.body;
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

    // Determine mood change based on interaction type
    let finalMoodChange = mood_change;
    let finalEnergyChange = energy_change;
    let finalIntimacyChange = intimacy_change;

    // Apply predefined mood changes based on interaction type
    switch (interaction_type) {
      case 'chat':
        // +10 to +20 for chat
        finalMoodChange = mood_change || Math.floor(Math.random() * 11) + 10;
        finalIntimacyChange = intimacy_change || 5;
        break;
      case 'task_complete':
        // +15 for completing task
        finalMoodChange = mood_change || 15;
        break;
      case 'gift':
        // +20 to +40 for gift
        finalMoodChange = mood_change || Math.floor(Math.random() * 21) + 20;
        finalIntimacyChange = intimacy_change || 10;
        break;
      case 'feed':
        // +10 to +15 for feeding
        finalMoodChange = mood_change || Math.floor(Math.random() * 6) + 10;
        break;
      case 'pet':
        // +5 to +10 for petting
        finalMoodChange = mood_change || Math.floor(Math.random() * 6) + 5;
        finalIntimacyChange = intimacy_change || 3;
        break;
      case 'neglect':
        // Negative mood for neglect
        finalMoodChange = mood_change || -10;
        break;
      case 'scold':
        // Negative mood for scolding
        finalMoodChange = mood_change || -15;
        finalIntimacyChange = intimacy_change || -5;
        break;
      default:
        // Use provided values or default to 0
        break;
    }

    // Insert interaction record
    await db.execute(
      `INSERT INTO interactions (fortune_id, interaction_type, mood_change, energy_change, intimacy_change, details)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        fortune.id,
        interaction_type,
        finalMoodChange,
        finalEnergyChange,
        finalIntimacyChange,
        JSON.stringify(details)
      ]
    );

    // Update fortune mood (with bounds)
    const newMood = Math.max(0, Math.min(100, fortune.mood_value + finalMoodChange));
    const newEnergy = Math.max(0, Math.min(100, fortune.energy_value + finalEnergyChange));
    const newIntimacy = Math.max(0, Math.min(100, fortune.intimacy_value + finalIntimacyChange));

    // Update fortune with new values and last interaction time
    await db.execute(
      `UPDATE fortunes
       SET mood_value = ?, energy_value = ?, intimacy_value = ?, last_interaction_at = NOW()
       WHERE id = ?`,
      [newMood, newEnergy, newIntimacy, fortune.id]
    );

    res.json({
      message: 'Interaction recorded',
      mood_change: finalMoodChange,
      energy_change: finalEnergyChange,
      intimacy_change: finalIntimacyChange,
      new_mood: newMood,
      new_energy: newEnergy,
      new_intimacy: newIntimacy,
      mood_state: classifyMood(newMood)
    });
  } catch (err) {
    console.error('Emotion interact error:', err);
    res.status(500).json({ error: 'Failed to record interaction' });
  }
});

// Manual mood update (for testing or admin)
router.post('/update', authenticate, async (req, res) => {
  try {
    const { mood_value, energy_value, intimacy_value } = req.body;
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

    // Update values if provided
    let updates = [];
    let params = [];

    if (mood_value !== undefined) {
      updates.push('mood_value = ?');
      params.push(Math.max(0, Math.min(100, mood_value)));
    }

    if (energy_value !== undefined) {
      updates.push('energy_value = ?');
      params.push(Math.max(0, Math.min(100, energy_value)));
    }

    if (intimacy_value !== undefined) {
      updates.push('intimacy_value = ?');
      params.push(Math.max(0, Math.min(100, intimacy_value)));
    }

    if (updates.length > 0) {
      updates.push('last_interaction_at = NOW()');
      params.push(fortune.id);

      await db.execute(
        `UPDATE fortunes SET ${updates.join(', ')} WHERE id = ?`,
        params
      );
    }

    res.json({ message: 'Mood updated successfully' });
  } catch (err) {
    console.error('Emotion update error:', err);
    res.status(500).json({ error: 'Failed to update mood' });
  }
});

module.exports = router;