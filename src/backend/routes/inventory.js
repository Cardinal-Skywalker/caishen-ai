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
router.get('/', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const { limit = 50, offset = 0 } = req.query;

    const fortune = await getFortuneByUserId(db, req.userId);
    if (!fortune) {
      return res.status(404).json({ success: false, error: 'NOT_FOUND', message: '财神不存在' });
    }

    const [inventory] = await db.execute(
      `SELECT
        ui.id as inventoryId,
        ui.item_id as itemId,
        ui.quantity,
        ui.total_received,
        ui.total_sent,
        s.name as itemName,
        s.icon_url as itemImage,
        s.category,
        s.effect_mood,
        s.effect_energy,
        s.giftable,
        s.gift_message,
        s.description
       FROM user_inventory ui
       JOIN shop_items s ON ui.item_id = s.id
       WHERE ui.user_id = ?
       ORDER BY ui.updated_at DESC
       LIMIT ? OFFSET ?`,
      [req.userId, parseInt(limit), parseInt(offset)]
    );

    res.json({
      success: true,
      inventory: inventory.map(item => ({
        itemId: item.itemId,
        itemName: item.itemName,
        itemImage: item.itemImage,
        quantity: item.quantity,
        totalReceived: item.total_received,
        totalSent: item.total_sent,
        isGiftable: !!item.giftable
      }))
    });
  } catch (err) {
    console.error('Inventory list error:', err);
    res.status(500).json({ success: false, error: 'SERVER_ERROR', message: '获取背包失败' });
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
        ui.id as inventoryId,
        ui.item_id as itemId,
        ui.quantity,
        ui.total_received,
        ui.total_sent,
        s.name as itemName,
        s.icon_url as itemImage,
        s.description,
        s.giftable,
        s.gift_message,
        s.effect_mood,
        s.effect_energy,
        s.category
       FROM user_inventory ui
       JOIN shop_items s ON ui.item_id = s.id
       WHERE ui.user_id = ? AND ui.item_id = ?`,
      [req.userId, itemId]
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
        ui.item_id as itemId,
        ui.quantity,
        s.name as itemName,
        s.icon_url as itemImage,
        s.giftable
       FROM user_inventory ui
       JOIN shop_items s ON ui.item_id = s.id
       WHERE ui.user_id = ? AND s.giftable = 1 AND ui.quantity > 0
       ORDER BY ui.quantity DESC`,
      [req.userId]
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
       LIMIT ? OFFSET ?`,
      [req.userId, parseInt(limit), parseInt(offset)]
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

    // Check if user has the item
    const [userItems] = await connection.execute(
      'SELECT * FROM user_inventory WHERE user_id = ? AND item_id = ? FOR UPDATE',
      [req.userId, itemId]
    );

    if (userItems.length === 0) {
      await connection.rollback();
      return res.status(400).json({ success: false, error: 'ITEM_NOT_OWNED', message: '您没有此物品' });
    }

    const userItem = userItems[0];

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

    // Reduce user inventory quantity
    const newQuantity = userItem.quantity - quantity;
    if (newQuantity === 0) {
      await connection.execute(
        'DELETE FROM user_inventory WHERE user_id = ? AND item_id = ?',
        [req.userId, itemId]
      );
    } else {
      await connection.execute(
        'UPDATE user_inventory SET quantity = ?, total_sent = total_sent + ? WHERE user_id = ? AND item_id = ?',
        [newQuantity, quantity, req.userId, itemId]
      );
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

module.exports = router;