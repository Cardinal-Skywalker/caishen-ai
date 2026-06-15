/**
 * Fortune Assets Routes
 * Manages fortune character images, evolution, equipment, and visual configuration.
 *
 * Endpoints:
 * - GET  /api/fortune-assets/visual           - Get user's current visual config
 * - GET  /api/fortune-assets/stage/:stage     - Get all assets for a stage
 * - POST /api/fortune-assets/generate-character  - Generate character image for a (fortune, stage)
 * - POST /api/fortune-assets/generate-background - Generate background for shop item
 * - POST /api/fortune-assets/generate-costume    - Generate costume for shop item
 * - POST /api/fortune-assets/equip            - Equip a background or costume
 * - POST /api/fortune-assets/unequip          - Unequip background or costume
 * - POST /api/fortune-assets/evolve           - Try to evolve to next stage
 * - GET  /api/fortune-assets/evolution-info   - Get evolution thresholds and progress
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const imageService = require('../services/imageService');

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

// Auth middleware for admin
const authenticateAdmin = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'No token provided' });
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.isAdmin) return res.status(403).json({ error: 'Admin access required' });
    req.isAdmin = true;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

/**
 * Evolution thresholds per stage (intimacy required to reach that stage).
 * Stage 1: 0 (default)
 * Stage 2: 100
 * Stage 3: 300
 * Stage 4: 600
 * Stage 5: 1000
 */
const EVOLUTION_THRESHOLDS = {
  1: 0,
  2: 100,
  3: 300,
  4: 600,
  5: 1000
};

const STAGE_NAMES = {
  1: '初现',
  2: '小成',
  3: '大成',
  4: '圆满',
  5: '极道'
};

/**
 * GET /api/fortune-assets/visual
 * Returns the user's current visual configuration:
 * - character image (composed of base + bg + costume + accessory based on equipment)
 * - equipped background name + cost
 * - equipped costume name + cost
 * - equipped accessory name + cost
 * - mood/energy/coins etc.
 */
router.get('/visual', authenticate, async (req, res) => {
  try {
    const db = global.db;

    // Get user's fortune record
    const [fortunes] = await db.execute(
      `SELECT id, fortune_code, fortune_name, fortune_title, mood_value, energy_value,
              intimacy_value, coin_balance, evolution_stage, equipped_background_id,
              equipped_costume_id, equipped_accessory_id
       FROM fortunes WHERE user_id = ?`,
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }

    const fortune = fortunes[0];
    const fortuneCode = fortune.fortune_code || 'zhaogongming';
    const stage = fortune.evolution_stage || 1;

    // Get item info for each equipped slot
    const equipped = {
      background: null,
      costume: null,
      accessory: null
    };
    for (const [slot, id] of [
      ['background', fortune.equipped_background_id],
      ['costume', fortune.equipped_costume_id],
      ['accessory', fortune.equipped_accessory_id]
    ]) {
      if (id) {
        const [rows] = await db.execute(
          'SELECT id, name, category FROM shop_items WHERE id = ?',
          [id]
        );
        if (rows.length > 0) equipped[slot] = rows[0];
      }
    }

    // Determine the most specific asset_type to look up
    // Priority: full combination > with bg > with cos > with acc > default character
    const bgCode = equipped.background ? imageService.BG_ITEM_MAP[equipped.background.id] : null;
    const costumeCode = equipped.costume ? imageService.COSTUME_ITEM_MAP[equipped.costume.id] : null;
    const accCode = equipped.accessory ? imageService.ACCESSORY_ITEM_MAP[equipped.accessory.id] : null;

    let characterImage = null;
    let foundAssetType = null;

    // Try most specific combinations first (in priority order)
    const candidates = [
      // All three
      bgCode && costumeCode && accCode ? `bg_${bgCode}_cos_${costumeCode}_acc_${accCode}` : null,
      // bg + costume
      bgCode && costumeCode ? `bg_${bgCode}_cos_${costumeCode}` : null,
      // bg + accessory
      bgCode && accCode ? `bg_${bgCode}_acc_${accCode}` : null,
      // costume + accessory
      costumeCode && accCode ? `cos_${costumeCode}_acc_${accCode}` : null,
      // Just one
      bgCode ? `bg_${bgCode}` : null,
      costumeCode ? `cos_${costumeCode}` : null,
      accCode ? `acc_${accCode}` : null,
      'character'
    ].filter(Boolean);

    for (const assetType of candidates) {
      const [rows] = await db.execute(
        `SELECT image_url, prompt_text FROM fortune_assets
         WHERE fortune_code = ? AND stage = ? AND asset_type = ?
         ORDER BY is_default DESC, generated_at DESC LIMIT 1`,
        [fortuneCode, stage, assetType]
      );
      if (rows.length > 0) {
        characterImage = rows[0].image_url;
        foundAssetType = assetType;
        break;
      }
    }

    // Lazy-generate: if no exact match for a non-default combination,
    // try to generate it now (only if API key is configured)
    if (!characterImage && foundAssetType !== 'character' && process.env.MINIMAX_IMAGE_API_KEY) {
      const bestCandidate = candidates[0];
      if (bestCandidate && bestCandidate !== 'character') {
        try {
          const generated = await imageService.generateCombinedImage(fortuneCode, stage, {
            bgCode, costumeCode, accCode
          });
          if (generated.success && generated.url) {
            await db.execute(
              `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, prompt_text, is_default)
               VALUES (?, ?, ?, ?, ?, 1)
               ON DUPLICATE KEY UPDATE image_url = VALUES(image_url), generated_at = NOW()`,
              [fortuneCode, stage, bestCandidate, generated.url, generated.prompt]
            );
            characterImage = generated.url;
            foundAssetType = bestCandidate;
            console.log(`[fortune-assets/visual] Lazy-generated ${bestCandidate} for ${fortuneCode} stage ${stage}`);
          }
        } catch (e) {
          console.warn('[fortune-assets/visual] Lazy gen failed:', e.message);
        }
      }
    }

    // Fallback to base character or placeholder
    if (!characterImage) {
      const [baseRow] = await db.execute(
        `SELECT image_url FROM fortune_assets
         WHERE fortune_code = ? AND stage = ? AND asset_type = 'character' LIMIT 1`,
        [fortuneCode, stage]
      );
      if (baseRow.length > 0) {
        characterImage = baseRow[0].image_url;
        foundAssetType = 'character';
      }
    }

    if (!characterImage) {
      characterImage = imageService.getPlaceholderUrl('character', fortuneCode, stage);
    }

    res.json({
      success: true,
      visual: {
        fortune_id: fortune.id,
        fortune_code: fortuneCode,
        fortune_name: fortune.fortune_name,
        fortune_title: fortune.fortune_title,
        evolution_stage: stage,
        stage_name: STAGE_NAMES[stage],
        character_image: characterImage,
        character_asset_type: foundAssetType,
        equipped_background: equipped.background,
        equipped_costume: equipped.costume,
        equipped_accessory: equipped.accessory,
        mood: fortune.mood_value,
        energy: fortune.energy_value,
        intimacy: fortune.intimacy_value,
        coins: fortune.coin_balance,
        next_stage_threshold: EVOLUTION_THRESHOLDS[stage + 1] || null,
        current_threshold: EVOLUTION_THRESHOLDS[stage],
        can_evolve: stage < 5 && fortune.intimacy_value >= (EVOLUTION_THRESHOLDS[stage + 1] || Infinity)
      }
    });
  } catch (err) {
    console.error('[fortune-assets/visual] error:', err);
    res.status(500).json({ error: 'Failed to load visual config' });
  }
});

/**
 * GET /api/fortune-assets/evolution-info
 * Returns evolution progress for the current user.
 */
router.get('/evolution-info', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const [fortunes] = await db.execute(
      'SELECT id, fortune_code, evolution_stage, intimacy_value FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    const f = fortunes[0];
    const currentStage = f.evolution_stage || 1;
    const nextStage = currentStage + 1;
    const nextThreshold = EVOLUTION_THRESHOLDS[nextStage] || null;

    res.json({
      success: true,
      current_stage: currentStage,
      current_stage_name: STAGE_NAMES[currentStage],
      intimacy: f.intimacy_value,
      next_stage: nextStage <= 5 ? nextStage : null,
      next_stage_name: nextStage <= 5 ? STAGE_NAMES[nextStage] : null,
      next_threshold: nextThreshold,
      current_threshold: EVOLUTION_THRESHOLDS[currentStage],
      can_evolve: nextThreshold !== null && f.intimacy_value >= nextThreshold,
      progress: nextThreshold
        ? Math.min(100, Math.round((f.intimacy_value / nextThreshold) * 100))
        : 100,
      all_thresholds: EVOLUTION_THRESHOLDS,
      stage_names: STAGE_NAMES
    });
  } catch (err) {
    console.error('[fortune-assets/evolution-info] error:', err);
    res.status(500).json({ error: 'Failed to load evolution info' });
  }
});

/**
 * POST /api/fortune-assets/evolve
 * Evolve to the next stage if intimacy threshold is met.
 */
router.post('/evolve', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const [fortunes] = await db.execute(
      'SELECT id, fortune_code, evolution_stage, intimacy_value FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    const f = fortunes[0];
    const currentStage = f.evolution_stage || 1;

    if (currentStage >= 5) {
      return res.status(400).json({ success: false, error: 'ALREADY_MAX', message: '已达到最高阶段' });
    }
    const nextStage = currentStage + 1;
    const threshold = EVOLUTION_THRESHOLDS[nextStage];

    if (f.intimacy_value < threshold) {
      return res.status(400).json({
        success: false,
        error: 'INSUFFICIENT_INTIMACY',
        message: `亲密度不足，需要 ${threshold}，当前 ${f.intimacy_value}`,
        required: threshold,
        current: f.intimacy_value
      });
    }

    // Update fortune stage
    await db.execute(
      'UPDATE fortunes SET evolution_stage = ?, intimacy_threshold = ?, last_evolved_at = NOW() WHERE id = ?',
      [nextStage, threshold, f.id]
    );

    // Record evolution history
    await db.execute(
      'INSERT INTO fortune_evolution_history (fortune_id, from_stage, to_stage, intimacy_at_evolution) VALUES (?, ?, ?, ?)',
      [f.id, currentStage, nextStage, f.intimacy_value]
    );

    // Try to load the new stage's character image (if not present, generate placeholder)
    const [charAssets] = await db.execute(
      `SELECT image_url FROM fortune_assets WHERE fortune_code = ? AND stage = ? AND asset_type = 'character' LIMIT 1`,
      [f.fortune_code, nextStage]
    );
    const characterImage = charAssets[0]?.image_url || imageService.getPlaceholderUrl('character', f.fortune_code, nextStage);

    res.json({
      success: true,
      message: `恭喜进化为 ${STAGE_NAMES[nextStage]}！`,
      from_stage: currentStage,
      to_stage: nextStage,
      stage_name: STAGE_NAMES[nextStage],
      character_image: characterImage
    });
  } catch (err) {
    console.error('[fortune-assets/evolve] error:', err);
    res.status(500).json({ error: 'Failed to evolve' });
  }
});

/**
 * POST /api/fortune-assets/equip
 * Body: { item_id, slot: 'background' | 'costume' | 'accessory' }
 */
router.post('/equip', authenticate, async (req, res) => {
  try {
    const { item_id, slot } = req.body;
    if (!item_id || !['background', 'costume', 'accessory'].includes(slot)) {
      return res.status(400).json({ error: 'item_id and slot (background/costume/accessory) required' });
    }

    const db = global.db;

    // Verify user owns this item
    const [inv] = await db.execute(
      'SELECT id, quantity FROM user_inventory WHERE user_id = ? AND item_id = ?',
      [req.userId, item_id]
    );
    if (inv.length === 0 || inv[0].quantity < 1) {
      return res.status(400).json({ success: false, error: 'NOT_OWNED', message: '尚未拥有该物品' });
    }

    // Get item details to confirm category
    const [items] = await db.execute(
      'SELECT id, name, category, evolution_required_stage FROM shop_items WHERE id = ?',
      [item_id]
    );
    if (items.length === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }
    const item = items[0];
    if (item.category !== slot) {
      const slotName = slot === 'background' ? '背景' : slot === 'costume' ? '服装' : '配饰';
      return res.status(400).json({ success: false, error: 'CATEGORY_MISMATCH', message: `该物品不是${slotName}` });
    }

    // Check evolution requirement
    const [fortunes] = await db.execute(
      'SELECT id, evolution_stage FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    const fortune = fortunes[0];
    if ((item.evolution_required_stage || 0) > fortune.evolution_stage) {
      return res.status(400).json({
        success: false,
        error: 'STAGE_TOO_LOW',
        message: `需要进化到 ${STAGE_NAMES[item.evolution_required_stage]} 才能使用`,
        required_stage: item.evolution_required_stage,
        current_stage: fortune.evolution_stage
      });
    }

    // Equip
    const column = `equipped_${slot}_id`;
    await db.execute(
      `UPDATE fortunes SET ${column} = ? WHERE id = ?`,
      [item_id, fortune.id]
    );

    // Determine if we need to lazy-generate a combination image
    // (i.e. the new visual now has a costume/accessory/bg that wasn't equipped before)
    // Fetch the full equipped state
    const [fortuneState] = await db.execute(
      `SELECT fortune_code, evolution_stage, equipped_background_id, equipped_costume_id, equipped_accessory_id
       FROM fortunes WHERE id = ?`,
      [fortune.id]
    );
    const fs = fortuneState[0];
    const bgCode = fs.equipped_background_id ? imageService.BG_ITEM_MAP[fs.equipped_background_id] : null;
    const costumeCode = fs.equipped_costume_id ? imageService.COSTUME_ITEM_MAP[fs.equipped_costume_id] : null;
    const accCode = fs.equipped_accessory_id ? imageService.ACCESSORY_ITEM_MAP[fs.equipped_accessory_id] : null;
    const requiredAssetType = imageService.getAssetTypeKey(bgCode, costumeCode, accCode);

    const [hasAsset] = await db.execute(
      `SELECT id FROM fortune_assets WHERE fortune_code = ? AND stage = ? AND asset_type = ? LIMIT 1`,
      [fs.fortune_code, fs.evolution_stage, requiredAssetType]
    );

    let needsGeneration = hasAsset.length === 0 && requiredAssetType !== 'character';

    res.json({
      success: true,
      message: `已装备 ${item.name}`,
      slot,
      item_id,
      needs_combination_generation: needsGeneration,
      combination: {
        fortune_code: fs.fortune_code,
        stage: fs.evolution_stage,
        bg_item_id: fs.equipped_background_id,
        costume_item_id: fs.equipped_costume_id,
        accessory_item_id: fs.equipped_accessory_id
      }
    });
  } catch (err) {
    console.error('[fortune-assets/equip] error:', err);
    res.status(500).json({ error: 'Failed to equip' });
  }
});

/**
 * POST /api/fortune-assets/unequip
 * Body: { slot: 'background' | 'costume' }
 */
router.post('/unequip', authenticate, async (req, res) => {
  try {
    const { slot } = req.body;
    if (!['background', 'costume', 'accessory'].includes(slot)) {
      return res.status(400).json({ error: 'slot required (background/costume)' });
    }

    const db = global.db;
    const column = slot === 'background' ? 'equipped_background_id' : 'equipped_costume_id';
    await db.execute(
      `UPDATE fortunes SET ${column} = NULL WHERE user_id = ?`,
      [req.userId]
    );

    res.json({ success: true, message: '已卸下' });
  } catch (err) {
    console.error('[fortune-assets/unequip] error:', err);
    res.status(500).json({ error: 'Failed to unequip' });
  }
});

/**
 * POST /api/fortune-assets/generate-character   (admin)
 * Body: { fortune_code, stage, force?: boolean, apiKey?, apiEndpoint?, model? }
 * Generates (or regenerates) the character image for a (fortune, stage) pair.
 */
router.post('/generate-character', authenticateAdmin, async (req, res) => {
  try {
    const { fortune_code, stage, force = false, apiKey, apiEndpoint, model } = req.body;
    if (!fortune_code || !stage) {
      return res.status(400).json({ error: 'fortune_code and stage required' });
    }

    const db = global.db;

    // Check if asset already exists
    const [existing] = await db.execute(
      `SELECT id FROM fortune_assets WHERE fortune_code = ? AND stage = ? AND asset_type = 'character'`,
      [fortune_code, stage]
    );

    if (existing.length > 0 && !force) {
      return res.json({
        success: true,
        message: '图片已存在，跳过生成',
        skipped: true
      });
    }

    // Call image API
    const result = await imageService.generateCharacterImage(fortune_code, stage, { apiKey, apiEndpoint, model });

    if (!result.success) {
      // Use placeholder
      const placeholder = imageService.getPlaceholderUrl('character', fortune_code, stage);
      if (existing.length > 0) {
        await db.execute(
          'UPDATE fortune_assets SET image_url = ?, prompt_text = ?, is_default = 1, generated_at = NOW() WHERE id = ?',
          [placeholder, result.prompt || null, existing[0].id]
        );
      } else {
        await db.execute(
          `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, prompt_text, is_default)
           VALUES (?, ?, 'character', ?, ?, 1)`,
          [fortune_code, stage, placeholder, result.prompt || null]
        );
      }
      return res.json({
        success: true,
        message: 'API未配置，已生成占位图',
        url: placeholder,
        placeholder: true
      });
    }

    // Save real image URL
    if (existing.length > 0) {
      await db.execute(
        'UPDATE fortune_assets SET image_url = ?, prompt_text = ?, is_default = 1, generated_at = NOW() WHERE id = ?',
        [result.url, result.prompt, existing[0].id]
      );
    } else {
      await db.execute(
        `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, prompt_text, is_default)
         VALUES (?, ?, 'character', ?, ?, 1)`,
        [fortune_code, stage, result.url, result.prompt]
      );
    }

    res.json({
      success: true,
      message: '已生成财神形象',
      url: result.url
    });
  } catch (err) {
    console.error('[fortune-assets/generate-character] error:', err);
    res.status(500).json({ error: 'Failed to generate character image' });
  }
});

/**
 * POST /api/fortune-assets/generate-background  (admin)
 * Body: { theme, item_id?, force?, apiKey?, ... }
 * Generates a background image, optionally for a specific shop item.
 */
router.post('/generate-background', authenticateAdmin, async (req, res) => {
  try {
    const { theme, item_id, force = false, apiKey, apiEndpoint, model } = req.body;
    if (!theme) return res.status(400).json({ error: 'theme required' });

    const db = global.db;
    const result = await imageService.generateBackgroundImage(theme, { apiKey, apiEndpoint, model });
    if (!result.success) {
      const placeholder = imageService.getPlaceholderUrl('background', theme, 1);
      if (item_id) {
        await db.execute(
          'UPDATE shop_items SET background_image_url = ? WHERE id = ?',
          [placeholder, item_id]
        );
      }
      return res.json({ success: true, url: placeholder, placeholder: true, message: 'API未配置，使用占位图' });
    }

    if (item_id) {
      await db.execute(
        'UPDATE shop_items SET background_image_url = ? WHERE id = ?',
        [result.url, item_id]
      );
    }

    res.json({ success: true, url: result.url, prompt: result.prompt });
  } catch (err) {
    console.error('[fortune-assets/generate-background] error:', err);
    res.status(500).json({ error: 'Failed to generate background' });
  }
});

/**
 * POST /api/fortune-assets/generate-costume  (admin)
 */
router.post('/generate-costume', authenticateAdmin, async (req, res) => {
  try {
    const { style, item_id, force = false, apiKey, apiEndpoint, model } = req.body;
    if (!style) return res.status(400).json({ error: 'style required' });

    const db = global.db;
    const result = await imageService.generateCostumeImage(style, { apiKey, apiEndpoint, model });
    if (!result.success) {
      const placeholder = imageService.getPlaceholderUrl('costume', style, 1);
      if (item_id) {
        await db.execute(
          'UPDATE shop_items SET preview_image_url = ? WHERE id = ?',
          [placeholder, item_id]
        );
      }
      return res.json({ success: true, url: placeholder, placeholder: true, message: 'API未配置，使用占位图' });
    }

    if (item_id) {
      await db.execute(
        'UPDATE shop_items SET preview_image_url = ? WHERE id = ?',
        [result.url, item_id]
      );
    }

    res.json({ success: true, url: result.url, prompt: result.prompt });
  } catch (err) {
    console.error('[fortune-assets/generate-costume] error:', err);
    res.status(500).json({ error: 'Failed to generate costume' });
  }
});

/**
 * POST /api/fortune-assets/generate-combination  (admin)
 * Body: { fortune_code, stage, bgItemId?, costumeItemId?, accessoryItemId?, force?, apiKey?, apiEndpoint?, model? }
 * Generates a combined character image (e.g. "fortune with bg X and costume Y").
 * Used to lazily populate missing combinations when user equips something.
 */
router.post('/generate-combination', authenticateAdmin, async (req, res) => {
  try {
    const { fortune_code, stage, bgItemId, costumeItemId, accessoryItemId, force = false, apiKey, apiEndpoint, model } = req.body;
    if (!fortune_code || !stage) {
      return res.status(400).json({ error: 'fortune_code and stage required' });
    }

    const db = global.db;
    const bgCode = bgItemId ? imageService.BG_ITEM_MAP[bgItemId] : null;
    const costumeCode = costumeItemId ? imageService.COSTUME_ITEM_MAP[costumeItemId] : null;
    const accCode = accessoryItemId ? imageService.ACCESSORY_ITEM_MAP[accessoryItemId] : null;
    const assetType = imageService.getAssetTypeKey(bgCode, costumeCode, accCode);

    // Skip if exists and not forced
    if (!force) {
      const [existing] = await db.execute(
        `SELECT id, image_url FROM fortune_assets WHERE fortune_code = ? AND stage = ? AND asset_type = ? LIMIT 1`,
        [fortune_code, stage, assetType]
      );
      if (existing.length > 0) {
        return res.json({ success: true, message: '图片已存在', url: existing[0].image_url, skipped: true });
      }
    }

    const result = await imageService.generateCombinedImage(fortune_code, stage, {
      bgCode, costumeCode, accCode, apiKey, apiEndpoint, model
    });

    if (!result.success) {
      return res.status(500).json({ success: false, error: result.error || 'Generation failed' });
    }

    // Upsert
    await db.query(
      `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, prompt_text, is_default)
       VALUES (?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE image_url = VALUES(image_url), prompt_text = VALUES(prompt_text), generated_at = NOW()`,
      [fortune_code, stage, assetType, result.url, result.prompt]
    );

    res.json({ success: true, message: '组合图生成成功', url: result.url, assetType });
  } catch (err) {
    console.error('[fortune-assets/generate-combination] error:', err);
    res.status(500).json({ error: 'Failed to generate combination' });
  }
});

/**
 * GET /api/fortune-assets/stage/:stage
 * List all character assets for a given stage (across all fortunes).
 */
router.get('/stage/:stage', authenticate, async (req, res) => {
  try {
    const stage = parseInt(req.params.stage, 10);
    if (isNaN(stage) || stage < 1 || stage > 5) {
      return res.status(400).json({ error: 'Invalid stage (1-5)' });
    }
    const db = global.db;
    const [assets] = await db.execute(
      `SELECT fortune_code, image_url, prompt_text FROM fortune_assets
       WHERE stage = ? AND asset_type = 'character' AND is_default = 1`,
      [stage]
    );
    res.json({ success: true, stage, stage_name: STAGE_NAMES[stage], assets });
  } catch (err) {
    console.error('[fortune-assets/stage] error:', err);
    res.status(500).json({ error: 'Failed to list stage assets' });
  }
});

module.exports = router;
