/**
 * Shop Routes - Items and purchases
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

// Get shop items
router.get('/items', authenticate, async (req, res) => {
  try {
    const { category = 'all' } = req.query;
    const db = global.db;
    
    let whereClause = '';
    const params = [];
    
    if (category !== 'all') {
      whereClause = 'WHERE category = ?';
      params.push(category);
    }
    
    const [items] = await db.execute(
      `SELECT * FROM shop_items ${whereClause} ORDER BY price ASC`,
      params
    );
    
    // Get user inventory
    const [fortunes] = await db.execute(
      'SELECT id, coin_balance FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    const [inventory] = await db.execute(
      `SELECT item_id, quantity FROM inventory WHERE fortune_id = ?`,
      [fortunes[0].id]
    );
    
    const ownedItems = new Map(inventory.map(i => [i.item_id, i.quantity]));
    
    // Mark owned items
    const itemsWithOwned = items.map(item => ({
      ...item,
      owned: ownedItems.has(item.id) ? ownedItems.get(item.id) : 0
    }));
    
    res.json({
      items: itemsWithOwned,
      coinBalance: fortunes[0].coin_balance
    });
  } catch (err) {
    console.error('Shop items error:', err);
    res.status(500).json({ error: 'Failed to get items' });
  }
});

// Purchase item - now integrates with user_inventory
router.post('/buy', authenticate, async (req, res) => {
  try {
    const { item_id, quantity = 1 } = req.body;
    const db = global.db;

    if (!item_id) {
      return res.status(400).json({ success: false, error: 'ITEM_REQUIRED', message: '请选择商品' });
    }

    // Get fortune
    const [fortunes] = await db.execute(
      'SELECT id, coin_balance FROM fortunes WHERE user_id = ?',
      [req.userId]
    );

    if (fortunes.length === 0) {
      return res.status(404).json({ success: false, error: 'NOT_FOUND', message: '财神不存在' });
    }

    const fortune = fortunes[0];

    // Get item
    const [items] = await db.execute(
      'SELECT * FROM shop_items WHERE id = ?',
      [item_id]
    );

    if (items.length === 0) {
      return res.status(404).json({ success: false, error: 'NOT_FOUND', message: '商品不存在' });
    }

    const item = items[0];
    const totalCost = item.price * quantity;

    // Check balance
    if (fortune.coin_balance < totalCost) {
      return res.status(400).json({ success: false, error: 'INSUFFICIENT_COINS', message: '金币不足' });
    }

    // Check inventory limit (stock)
    if (item.is_limited && item.inventory_count < quantity) {
      return res.status(400).json({ success: false, error: 'OUT_OF_STOCK', message: '库存不足' });
    }

    // Deduct coins from fortune
    await db.execute(
      'UPDATE fortunes SET coin_balance = coin_balance - ? WHERE id = ?',
      [totalCost, fortune.id]
    );

    // UPSERT to user_inventory - tracks user's owned items
    const [existingInv] = await db.execute(
      'SELECT id, quantity, total_received FROM user_inventory WHERE user_id = ? AND item_id = ?',
      [req.userId, item_id]
    );

    let newQuantity = 0;
    let newTotalReceived = 0;

    if (existingInv.length > 0) {
      // Update existing - accumulate quantity
      const currentQty = existingInv[0].quantity;
      const currentReceived = existingInv[0].total_received;
      newQuantity = currentQty + quantity;
      newTotalReceived = currentReceived + quantity;

      await db.execute(
        'UPDATE user_inventory SET quantity = ?, total_received = ? WHERE id = ?',
        [newQuantity, newTotalReceived, existingInv[0].id]
      );
    } else {
      // Insert new
      newQuantity = quantity;
      newTotalReceived = quantity;

      await db.execute(
        'INSERT INTO user_inventory (user_id, item_id, quantity, total_received) VALUES (?, ?, ?, ?)',
        [req.userId, item_id, quantity, quantity]
      );
    }

    // Also add to fortune-based inventory (for in-game use)
    const [existingFortuneInv] = await db.execute(
      'SELECT id, quantity FROM inventory WHERE fortune_id = ? AND item_id = ?',
      [fortune.id, item_id]
    );

    if (existingFortuneInv.length > 0) {
      await db.execute(
        'UPDATE inventory SET quantity = quantity + ? WHERE id = ?',
        [quantity, existingFortuneInv[0].id]
      );
    } else {
      await db.execute(
        'INSERT INTO inventory (fortune_id, item_id, quantity) VALUES (?, ?, ?)',
        [fortune.id, item_id, quantity]
      );
    }

    // Decrease stock if limited
    if (item.is_limited && item.inventory_count > 0) {
      await db.execute(
        'UPDATE shop_items SET inventory_count = inventory_count - ? WHERE id = ?',
        [quantity, item_id]
      );
    }

    // Apply item effects immediately (if consumable)
    if (item.effect_mood || item.effect_energy) {
      await db.execute(
        `UPDATE fortunes SET
         mood_value = LEAST(100, GREATEST(0, mood_value + ?)),
         energy_value = LEAST(100, GREATEST(0, energy_value + ?))
         WHERE id = ?`,
        [(item.effect_mood || 0) * quantity, (item.effect_energy || 0) * quantity, fortune.id]
      );
    }

    // Get updated coin balance
    const [updatedFortune] = await db.execute(
      'SELECT coin_balance FROM fortunes WHERE id = ?',
      [fortune.id]
    );

    res.json({
      success: true,
      message: '购买成功',
      coinBalance: updatedFortune[0].coin_balance,
      inventory: {
        itemId: item_id,
        quantity: newQuantity,
        totalReceived: newTotalReceived
      }
    });
  } catch (err) {
    console.error('Buy error:', err);
    res.status(500).json({ success: false, error: 'PURCHASE_FAILED', message: '购买失败' });
  }
});

// Get user inventory
router.get('/inventory', authenticate, async (req, res) => {
  try {
    const db = global.db;
    
    const [fortunes] = await db.execute(
      'SELECT id FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    const [inventory] = await db.execute(
      `SELECT i.quantity, s.*
       FROM inventory i
       JOIN shop_items s ON i.item_id = s.id
       WHERE i.fortune_id = ?`,
      [fortunes[0].id]
    );
    
    res.json({ inventory });
  } catch (err) {
    console.error('Inventory error:', err);
    res.status(500).json({ error: 'Failed to get inventory' });
  }
});

module.exports = router;