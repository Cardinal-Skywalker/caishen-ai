/**
 * Inventory Routes - User inventory and gifting
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');

// Auth middleware
const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ success: false, error: 'NO_TOKEN', message: '请先登录' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    res.status(401).json({ success: false, error: 'INVALID_TOKEN', message: '登录已过期' });
  }
};

// Helper to get fortune by user_id
const getFortuneByUserId = async (db, userId) => {
  const [fortunes] = await db.execute(
    'SELECT id, fortune_name, mood_value, intimacy_value, coin_balance FROM fortunes WHERE user_id = ?',
    [userId]
  );
  return fortunes[0] || null;
};

// GET /api/inventory - List user's inventory with items
// Merges items from BOTH user_inventory (user-owned) and inventory (fortune-bound).
// The same item from both sources is summed so quantity reflects total owned.
router.get('/', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const { limit = 50, offset = 0 } = req.query;

    const fortune = await getFortuneByUserId(db, req.userId);
    if (!fortune) {
      return res.status(404).json({ success: false, error: 'NOT_FOUND', message: '财神不存在' });
    }

    // Aggregate quantities from both sources
    const [rows] = await db.execute(
      `SELECT
        s.id as itemId,
        s.name as itemName,
        s.icon_url as itemImage,
        s.category,
        s.effect_mood,
        s.effect_energy,
        s.giftable,
        s.gift_message,
        s.description,
        s.evolution_required_stage,
        s.background_image_url,
        s.preview_image_url,
        COALESCE(SUM(qty), 0) as quantity
       FROM (
         SELECT item_id, quantity as qty FROM user_inventory WHERE user_id = ?
         UNION ALL
         SELECT item_id, quantity as qty FROM inventory WHERE fortune_id = ?
       ) combined
       JOIN shop_items s ON s.id = combined.item_id
       GROUP BY s.id
       HAVING quantity > 0
       ORDER BY s.category, s.id
       LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}`,
      [req.userId, fortune.id]
    );

    res.json({
      success: true,
      inventory: rows.map(item => ({
        itemId: item.itemId,
        itemName: item.itemName,
        itemImage: item.itemImage,
        category: item.category,
        effect_mood: item.effect_mood,
        effect_energy: item.effect_energy,
        isGiftable: !!item.giftable,
        evolution_required_stage: item.evolution_required_stage,
        quantity: item.quantity
      }))
    });
  } catch (err) {
    console.error('Inventory list error:', err);
    res.status(500).json({ success: false, error: 'SERVER_ERROR', message: '获取背包失败' });
  }
});

// GET /api/inventory/giftable - List items available for gifting
router.get('/giftable', authenticate, async (req, res) => {
  try {
    const db = global.db;

    const fortune = await getFortuneByUserId(db, req.userId);
    if (!fortune) {
      return res.status(404).json({ success: false, error: 'NOT_FOUND', message: '财神不存在' });
    }

    const [items] = await db.execute(
      `SELECT
        i.item_id as itemId,
        i.quantity,
        s.name as itemName,
        s.icon_url as itemImage,
        s.giftable
       FROM inventory i
       JOIN shop_items s ON i.item_id = s.id
       WHERE i.fortune_id = ? AND s.giftable = 1 AND i.quantity > 0
       ORDER BY i.quantity DESC`,
      [fortune.id]
    );

    res.json({
      success: true,
      items: items.map(item => ({
        itemId: item.itemId,
        itemName: item.itemName,
        itemImage: item.itemImage,
        quantity: item.quantity,
        canSend: item.quantity > 0
      }))
    });
  } catch (err) {
    console.error('Giftable items error:', err);
    res.status(500).json({ success: false, error: 'SERVER_ERROR', message: '获取可送礼物品失败' });
  }
});

// GET /api/inventory/gift-history - Send gift records
router.get('/gift-history', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const { limit = 20, offset = 0 } = req.query;

    const fortune = await getFortuneByUserId(db, req.userId);
    if (!fortune) {
      return res.status(404).json({ success: false, error: 'NOT_FOUND', message: '财神不存在' });
    }

    const [records] = await db.execute(
      `SELECT
        gr.id,
        gr.item_id as itemId,
        gr.quantity,
        gr.message,
        gr.created_at as sentAt,
        s.name as itemName,
        s.icon_url as itemImage
       FROM gift_records gr
       JOIN shop_items s ON gr.item_id = s.id
       WHERE gr.user_id = ?
       ORDER BY gr.created_at DESC
       LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}`,
      [req.userId]
    );

    res.json({
      success: true,
      records: records.map(record => ({
        id: record.id,
        itemId: record.itemId,
        itemName: record.itemName,
        itemImage: record.itemImage,
        quantity: record.quantity,
        message: record.message,
        sentAt: record.sentAt
      }))
    });
  } catch (err) {
    console.error('Gift history error:', err);
    res.status(500).json({ success: false, error: 'SERVER_ERROR', message: '获取送礼记录失败' });
  }
});

// GET /api/inventory/:itemId - Single item detail
router.get('/:itemId', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const { itemId } = req.params;

    const fortune = await getFortuneByUserId(db, req.userId);
    if (!fortune) {
      return res.status(404).json({ success: false, error: 'NOT_FOUND', message: '财神不存在' });
    }

    const [inventory] = await db.execute(
      `SELECT
        i.id as inventoryId,
        i.item_id as itemId,
        i.quantity,
        s.name as itemName,
        s.icon_url as itemImage,
        s.description,
        s.giftable,
        s.gift_message,
        s.effect_mood,
        s.effect_energy,
        s.category
       FROM inventory i
       JOIN shop_items s ON i.item_id = s.id
       WHERE i.fortune_id = ? AND i.item_id = ?`,
      [fortune.id, itemId]
    );

    if (inventory.length === 0) {
      return res.status(404).json({ success: false, error: 'ITEM_NOT_FOUND', message: '物品不存在' });
    }

    const item = inventory[0];
    res.json({
      success: true,
      item: {
        itemId: item.itemId,
        itemName: item.itemName,
        itemImage: item.itemImage,
        quantity: item.quantity,
        giftMessage: item.gift_message,
        isGiftable: !!item.giftable,
        effectMood: item.effect_mood,
        effectEnergy: item.effect_energy,
        category: item.category
      }
    });
  } catch (err) {
    console.error('Inventory detail error:', err);
    res.status(500).json({ success: false, error: 'SERVER_ERROR', message: '获取物品详情失败' });
  }
});

// POST /api/inventory/gift - Send gift to fortune
router.post('/gift', authenticate, async (req, res) => {
  const connection = await global.db.getConnection();
  try {
    await connection.beginTransaction();

    const { itemId, quantity = 1, message = '' } = req.body;

    if (!itemId) {
      await connection.rollback();
      return res.status(400).json({ success: false, error: 'MISSING_ITEM', message: '请选择要赠送的物品' });
    }

    if (quantity < 1) {
      await connection.rollback();
      return res.status(400).json({ success: false, error: 'INVALID_QUANTITY', message: '赠送数量必须大于0' });
    }

    const fortune = await getFortuneByUserId(connection, req.userId);
    if (!fortune) {
      await connection.rollback();
      return res.status(404).json({ success: false, error: 'NOT_FOUND', message: '财神不存在' });
    }

    // Check if user has the item (try BOTH inventory tables)
    let userItem = null;
    let inventorySource = null;  // 'fortune' or 'user'

    // First try fortune-bound inventory
    const [fortuneItems] = await connection.execute(
      'SELECT * FROM inventory WHERE fortune_id = ? AND item_id = ? FOR UPDATE',
      [fortune.id, itemId]
    );
    if (fortuneItems.length > 0) {
      userItem = fortuneItems[0];
      inventorySource = 'fortune';
    } else {
      // Then try user_inventory
      const [userInv] = await connection.execute(
        'SELECT * FROM user_inventory WHERE user_id = ? AND item_id = ? FOR UPDATE',
        [req.userId, itemId]
      );
      if (userInv.length > 0) {
        userItem = userInv[0];
        inventorySource = 'user';
      }
    }

    if (!userItem) {
      await connection.rollback();
      return res.status(400).json({ success: false, error: 'ITEM_NOT_OWNED', message: '您没有此物品' });
    }

    if (userItem.quantity < quantity) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        error: 'INSUFFICIENT_INVENTORY',
        message: '物品数量不足'
      });
    }

    // Check if item is giftable
    const [shopItems] = await connection.execute(
      'SELECT * FROM shop_items WHERE id = ? AND giftable = 1',
      [itemId]
    );

    if (shopItems.length === 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        error: 'NOT_GIFTABLE',
        message: '此物品不可用于赠送'
      });
    }

    const shopItem = shopItems[0];

    // Reduce user inventory quantity (from the correct source)
    const newQuantity = userItem.quantity - quantity;
    if (newQuantity === 0) {
      if (inventorySource === 'fortune') {
        await connection.execute(
          'DELETE FROM inventory WHERE fortune_id = ? AND item_id = ?',
          [fortune.id, itemId]
        );
      } else {
        await connection.execute(
          'DELETE FROM user_inventory WHERE user_id = ? AND item_id = ?',
          [req.userId, itemId]
        );
      }
    } else {
      if (inventorySource === 'fortune') {
        await connection.execute(
          'UPDATE inventory SET quantity = ? WHERE fortune_id = ? AND item_id = ?',
          [newQuantity, fortune.id, itemId]
        );
      } else {
        await connection.execute(
          'UPDATE user_inventory SET quantity = ? WHERE user_id = ? AND item_id = ?',
          [newQuantity, req.userId, itemId]
        );
      }
    }

    // Record gift
    const [giftResult] = await connection.execute(
      'INSERT INTO gift_records (user_id, fortune_id, item_id, quantity, message) VALUES (?, ?, ?, ?, ?)',
      [req.userId, fortune.id, itemId, quantity, message]
    );
    const giftRecordId = giftResult.insertId;

    // Give rewards to fortune: intimacy +10, mood +15
    const intimacyBonus = 10 * quantity;
    const moodBonus = 15 * quantity;

    await connection.execute(
      `UPDATE fortunes SET
       intimacy_value = LEAST(1000, intimacy_value + ?),
       mood_value = LEAST(100, GREATEST(0, mood_value + ?))
       WHERE id = ?`,
      [intimacyBonus, moodBonus, fortune.id]
    );

    await connection.commit();

    res.json({
      success: true,
      remainingQuantity: newQuantity,
      giftRecord: {
        id: giftRecordId,
        itemName: shopItem.name,
        quantity: quantity,
        sentAt: new Date().toISOString()
      },
      reward: {
        intimacyBonus,
        moodBonus
      }
    });
  } catch (err) {
    await connection.rollback();
    console.error('Gift error:', err);
    res.status(500).json({ success: false, error: 'SERVER_ERROR', message: '赠送失败' });
  } finally {
    connection.release();
  }
});

/**
 * POST /api/inventory/feed
 * Body: { item_id, quantity }
 * Feed an item from inventory to the fortune (consume item, gain mood/energy).
 * Only food-category items can be fed.
 */
router.post('/feed', authenticate, async (req, res) => {
  const connection = await global.db.getConnection();
  try {
    const { item_id, quantity = 1 } = req.body;
    if (!item_id) {
      return res.status(400).json({ success: false, error: 'ITEM_REQUIRED', message: '请选择物品' });
    }

    await connection.beginTransaction();

    // Check item exists and is food
    const [items] = await connection.execute(
      'SELECT * FROM shop_items WHERE id = ?',
      [item_id]
    );
    if (items.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, error: 'NOT_FOUND', message: '物品不存在' });
    }
    const item = items[0];
    if (item.category !== 'food') {
      await connection.rollback();
      return res.status(400).json({ success: false, error: 'NOT_FOOD', message: '只能投喂食物类物品' });
    }

    // Get fortune
    const [fortunes] = await connection.execute(
      'SELECT id, mood_value, energy_value FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    if (fortunes.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, error: 'NO_FORTUNE', message: '请先选择财神' });
    }
    const fortune = fortunes[0];

    // Check both user_inventory and fortune-bound inventory
    let inventorySource = null; // 'user' or 'fortune'
    let invRow = null;

    const [userInv] = await connection.execute(
      'SELECT id, quantity FROM user_inventory WHERE user_id = ? AND item_id = ?',
      [req.userId, item_id]
    );
    if (userInv.length > 0 && userInv[0].quantity >= quantity) {
      inventorySource = 'user';
      invRow = userInv[0];
    } else {
      const [fortuneInv] = await connection.execute(
        'SELECT id, quantity FROM inventory WHERE fortune_id = ? AND item_id = ?',
        [fortune.id, item_id]
      );
      if (fortuneInv.length > 0 && fortuneInv[0].quantity >= quantity) {
        inventorySource = 'fortune';
        invRow = fortuneInv[0];
      }
    }

    if (!invRow) {
      await connection.rollback();
      return res.status(400).json({ success: false, error: 'NOT_OWNED', message: '物品数量不足' });
    }

    // Deduct from inventory
    if (inventorySource === 'user') {
      await connection.execute(
        'UPDATE user_inventory SET quantity = quantity - ? WHERE id = ?',
        [quantity, invRow.id]
      );
    } else {
      await connection.execute(
        'UPDATE inventory SET quantity = quantity - ? WHERE id = ?',
        [quantity, invRow.id]
      );
    }

    // Apply effects to fortune: mood + energy + intimidad
    const moodGained = (item.effect_mood || 0) * quantity;
    const energyGained = (item.effect_energy || 0) * quantity;
    // Feeding also boosts intimacy: +5 per food item (regardless of category type)
    const intimacyGained = 5 * quantity;
    await connection.execute(
      `UPDATE fortunes SET
       mood_value = LEAST(100, GREATEST(0, mood_value + ?)),
       energy_value = LEAST(100, GREATEST(0, energy_value + ?)),
       intimacy_value = LEAST(1000, GREATEST(0, intimacy_value + ?))
       WHERE id = ?`,
      [moodGained, energyGained, intimacyGained, fortune.id]
    );

    // Record interaction (with all 3 effects)
    await connection.execute(
      `INSERT INTO interactions (fortune_id, interaction_type, mood_change, energy_change, intimacy_change)
       VALUES (?, 'feed', ?, ?, ?)`,
      [fortune.id, moodGained, energyGained, intimacyGained]
    );

    await connection.commit();

    res.json({
      success: true,
      message: '投喂成功',
      mood_gained: moodGained,
      energy_gained: energyGained,
      intimacy_gained: intimacyGained,
      item_name: item.name
    });
  } catch (err) {
    await connection.rollback();
    console.error('Feed error:', err);
    res.status(500).json({ success: false, error: 'SERVER_ERROR', message: '投喂失败' });
  } finally {
    connection.release();
  }
});

module.exports = router;