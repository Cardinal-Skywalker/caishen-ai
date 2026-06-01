/**
 * Fortune Evolution System - Form Changes
 *
 * Form evolution levels:
 * - 1: Apprentice (basic clothes, simple expressions)
 * - 2: Journeyer (travel attire)
 * - 3: Lord (cape + weapon, rich expressions)
 * - 4: Master (golden aura, dynamic effects)
 * - 5: Ultimate (customizable colors, user uploads)
 *
 * Evolution triggers:
 * - Relationship level requirement
 * - Task completion milestones
 * - Coin consumption
 */

const express = require('express');
const router = express.Router();

// Auth middleware
const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'No token' });

    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Form level definitions
const FORM_LEVELS = [
  {
    level: 1,
    name: 'Apprentice',
    min_intimacy: 0,
    skin_color: '#FFD700',
    has_cape: false,
    has_weapon: false,
    has_aura: false,
    expressions: ['neutral', 'slight_smile'],
    description: 'Basic appearance with simple expressions'
  },
  {
    level: 2,
    name: 'Journeyer',
    min_intimacy: 100,
    skin_color: '#FFC125',
    has_cape: false,
    has_weapon: false,
    has_aura: false,
    expressions: ['neutral', 'slight_smile', 'happy'],
    description: 'Travel attire ready for adventures'
  },
  {
    level: 3,
    name: 'Lord',
    min_intimacy: 600,
    skin_color: '#FFA500',
    has_cape: true,
    has_weapon: true,
    has_aura: false,
    expressions: ['neutral', 'slight_smile', 'happy', 'excited', 'playful'],
    description: 'With cape and weapon, rich expressions'
  },
  {
    level: 4,
    name: 'Master',
    min_intimacy: 1500,
    skin_color: '#FF8C00',
    has_cape: true,
    has_weapon: true,
    has_aura: true,
    aura_color: 'gold',
    expressions: ['neutral', 'slight_smile', 'happy', 'excited', 'playful', 'loving'],
    description: 'Golden aura and dynamic effects'
  },
  {
    level: 5,
    name: 'Ultimate',
    min_intimacy: 3000,
    skin_color: '#FF4500',
    has_cape: true,
    has_weapon: true,
    has_aura: true,
    aura_color: 'rainbow',
    customizable_colors: true,
    user_uploads: true,
    expressions: ['neutral', 'slight_smile', 'happy', 'excited', 'playful', 'loving', 'passionate', 'devoted'],
    description: 'Fully customizable with user uploads'
  }
];

// Evolution costs (coins required to unlock)
const EVOLUTION_COSTS = {
  2: 100,   // Journeyer: 100 coins
  3: 300,   // Lord: 300 coins
  4: 500,  // Master: 500 coins
  5: 1000  // Ultimate: 1000 coins
};

// Required tasks for evolution
const EVOLUTION_TASKS = {
  2: 10,   // Complete 10 tasks
  3: 30,  // Complete 30 tasks
  4: 50,  // Complete 50 tasks
  5: 100  // Complete 100 tasks
};

// Get current form info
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
    const coins = fortune.coins || 0;
    const tasksCompleted = fortune.tasks_completed || 0;

    // Calculate current form level based on intimacy
    let currentFormLevel = 1;
    for (let i = FORM_LEVELS.length - 1; i >= 0; i--) {
      if (intimacy >= FORM_LEVELS[i].min_intimacy) {
        currentFormLevel = FORM_LEVELS[i].level;
        break;
      }
    }

    // Get form config from fortune
    let formConfig = fortune.form_config ? JSON.parse(fortune.form_config) : {};

    // Determine next evolution
    const nextLevel = currentFormLevel < 5 ? FORM_LEVELS[currentFormLevel] : null;

    // Check if can evolve
    let canEvolve = false;
    let evolveRequirements = null;

    if (nextLevel) {
      const cost = EVOLUTION_COSTS[nextLevel.level] || 0;
      const requiredTasks = EVOLUTION_TASKS[nextLevel.level] || 0;

      canEvolve = coins >= cost && tasksCompleted >= requiredTasks;

      evolveRequirements = {
        coins_required: cost,
        coins_current: coins,
        tasks_required: requiredTasks,
        tasks_current: tasksCompleted,
        intimacy_required: nextLevel.min_intimacy,
        intimacy_current: intimacy
      };
    }

    res.json({
      current_form_level: currentFormLevel,
      current_form_name: FORM_LEVELS[currentFormLevel - 1].name,
      form_details: {
        ...FORM_LEVELS[currentFormLevel - 1],
        custom_color: formConfig.custom_color || FORM_LEVELS[currentFormLevel - 1].skin_color
      },
      next_form: nextLevel
        ? {
            level: nextLevel.level,
            name: nextLevel.name,
            cost: EVOLUTION_COSTS[nextLevel.level],
            tasks_required: EVOLUTION_TASKS[nextLevel.level]
          }
        : null,
      can_evolve: canEvolve,
      evolve_requirements: evolveRequirements,
      all_levels: FORM_LEVELS.map(l => ({
        level: l.level,
        name: l.name,
        min_intimacy: l.min_intimacy,
        description: l.description
      })),
      stats: {
        intimacy: intimacy,
        coins: coins,
        tasks_completed: tasksCompleted
      }
    });
  } catch (err) {
    console.error('Form get error:', err);
    res.status(500).json({ error: 'Failed to get form info' });
  }
});

// Evolve form (pay coins to unlock)
router.post('/evolve', authenticate, async (req, res) => {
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
    const currentIntimacy = fortune.intimacy_value;
    const currentCoins = fortune.coins || 0;
    const tasksCompleted = fortune.tasks_completed || 0;

    // Determine current form level
    let currentFormLevel = 1;
    for (let i = FORM_LEVELS.length - 1; i >= 0; i--) {
      if (currentIntimacy >= FORM_LEVELS[i].min_intimacy) {
        currentFormLevel = FORM_LEVELS[i].level;
        break;
      }
    }

    // Check if can evolve to next level
    const nextLevelNum = currentFormLevel + 1;
    if (nextLevelNum > 5) {
      return res.status(400).json({ error: 'Already at maximum form level' });
    }

    const nextForm = FORM_LEVELS[nextLevelNum - 1];
    const cost = EVOLUTION_COSTS[nextLevelNum] || 0;
    const requiredTasks = EVOLUTION_TASKS[nextLevelNum] || 0;

    // Check requirements
    if (currentCoins < cost) {
      return res.status(400).json({
        error: 'Not enough coins',
        coins_required: cost,
        coins_current: currentCoins
      });
    }

    if (tasksCompleted < requiredTasks) {
      return res.status(400).json({
        error: 'Not enough tasks completed',
        tasks_required: requiredTasks,
        tasks_current: tasksCompleted
      });
    }

    if (currentIntimacy < nextForm.min_intimacy) {
      return res.status(400).json({
        error: 'Not enough intimacy for this form',
        intimacy_required: nextForm.min_intimacy,
        intimacy_current: currentIntimacy
      });
    }

    // Deduct coins and evolve
    const newCoins = currentCoins - cost;

    // Store form config
    const formConfig = fortune.form_config ? JSON.parse(fortune.form_config) : {};
    formConfig.evolved_to = nextLevelNum;
    formConfig.last_evolution = new Date().toISOString();

    await db.execute(
      'UPDATE fortunes SET coins = ?, form_config = ? WHERE id = ?',
      [newCoins, JSON.stringify(formConfig), fortune.id]
    );

    res.json({
      success: true,
      old_form_level: currentFormLevel,
      new_form_level: nextLevelNum,
      new_form_name: nextForm.name,
      coins_spent: cost,
      new_coin_balance: newCoins,
      form_features: {
        has_cape: nextForm.has_cape,
        has_weapon: nextForm.has_weapon,
        has_aura: nextForm.has_aura,
        customizable_colors: nextForm.customizable_colors,
        user_uploads: nextForm.user_uploads,
        expressions: nextForm.expressions
      }
    });
  } catch (err) {
    console.error('Form evolve error:', err);
    res.status(500).json({ error: 'Failed to evolve form' });
  }
});

// Customize form colors (Ultimate only)
router.post('/customize', authenticate, async (req, res) => {
  try {
    const { skin_color, aura_color } = req.body;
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

    // Check if at Ultimate level
    let currentFormLevel = 1;
    for (let i = FORM_LEVELS.length - 1; i >= 0; i--) {
      if (intimacy >= FORM_LEVELS[i].min_intimacy) {
        currentFormLevel = FORM_LEVELS[i].level;
        break;
      }
    }

    if (currentFormLevel < 5) {
      return res.status(400).json({
        error: 'Customization requires Ultimate form level',
        current_level: currentFormLevel,
        required_level: 5
      });
    }

    // Validate colors
    const validColors = ['#FFD700', '#FFA500', '#FF4500', '#DC143C', '#8B4513', '#000000', '#FFFFFF'];
    const validAuras = ['gold', 'rainbow', 'blue', 'purple', 'green'];

    if (skin_color && !validColors.includes(skin_color)) {
      return res.status(400).json({ error: 'Invalid skin color' });
    }

    if (aura_color && !validAuras.includes(aura_color)) {
      return res.status(400).json({ error: 'Invalid aura color' });
    }

    // Update form config
    const formConfig = fortune.form_config ? JSON.parse(fortune.form_config) : {};
    if (skin_color) formConfig.custom_color = skin_color;
    if (aura_color) formConfig.custom_aura = aura_color;

    await db.execute(
      'UPDATE fortunes SET form_config = ? WHERE id = ?',
      [JSON.stringify(formConfig), fortune.id]
    );

    res.json({
      success: true,
      customized: {
        skin_color: skin_color || formConfig.custom_color,
        aura_color: aura_color || formConfig.custom_aura
      }
    });
  } catch (err) {
    console.error('Form customize error:', err);
    res.status(500).json({ error: 'Failed to customize form' });
  }
});

// Get available expressions for current form
router.get('/expressions', authenticate, async (req, res) => {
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

    // Calculate form level
    let currentFormLevel = 1;
    for (let i = FORM_LEVELS.length - 1; i >= 0; i--) {
      if (intimacy >= FORM_LEVELS[i].min_intimacy) {
        currentFormLevel = FORM_LEVELS[i].level;
        break;
      }
    }

    const form = FORM_LEVELS[currentFormLevel - 1];

    res.json({
      form_level: currentFormLevel,
      form_name: form.name,
      expressions: form.expressions,
      available_at: {
        level_1: ['neutral', 'slight_smile'],
        level_2: ['neutral', 'slight_smile', 'happy'],
        level_3: ['neutral', 'slight_smile', 'happy', 'excited', 'playful'],
        level_4: ['neutral', 'slight_smile', 'happy', 'excited', 'playful', 'loving'],
        level_5: ['neutral', 'slight_smile', 'happy', 'excited', 'playful', 'loving', 'passionate', 'devoted']
      }
    });
  } catch (err) {
    console.error('Form expressions error:', err);
    res.status(500).json({ error: 'Failed to get expressions' });
  }
});

module.exports = router;