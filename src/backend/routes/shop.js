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

// Purchase item
router.post('/buy', authenticate, async (req, res) => {
  try {
    const { item_id } = req.body;
    const db = global.db;
    
    if (!item_id) {
      return res.status(400).json({ error: 'Item ID required' });
    }
    
    // Get fortune
    const [fortunes] = await db.execute(
      'SELECT id, coin_balance FROM fortunes WHERE user_id = ?',
      [req.userId]
    );
    
    if (fortunes.length === 0) {
      return res.status(404).json({ error: 'Fortune not found' });
    }
    
    const fortune = fortunes[0];
    
    // Get item
    const [items] = await db.execute(
      'SELECT * FROM shop_items WHERE id = ?',
      [item_id]
    );
    
    if (items.length === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }
    
    const item = items[0];
    
    // Check balance
    if (fortune.coin_balance < item.price) {
      return res.status(400).json({ error: 'Insufficient coins' });
    }
    
    // Check inventory limit
    if (item.is_limited && item.inventory_count === 0) {
      return res.status(400).json({ error: 'Item out of stock' });
    }
    
    // Deduct coins
    await db.execute(
      'UPDATE fortunes SET coin_balance = coin_balance - ? WHERE id = ?',
      [item.price, fortune.id]
    );
    
    // Add to inventory
    const [existing] = await db.execute(
      'SELECT id, quantity FROM inventory WHERE fortune_id = ? AND item_id = ?',
      [fortune.id, item_id]
    );
    
    if (existing.length > 0) {
      await db.execute(
        'UPDATE inventory SET quantity = quantity + 1 WHERE id = ?',
        [existing[0].id]
      );
    } else {
      await db.execute(
        'INSERT INTO inventory (fortune_id, item_id, quantity) VALUES (?, ?, 1)',
        [fortune.id, item_id]
      );
    }
    
    // Decrease inventory if limited
    if (item.is_limited && item.inventory_count > 0) {
      await db.execute(
        'UPDATE shop_items SET inventory_count = inventory_count - 1 WHERE id = ?',
        [item_id]
      );
    }
    
    // Use item immediately (apply effects)
    if (item.effect_mood || item.effect_energy) {
      await db.execute(
        `UPDATE fortunes SET 
         mood_value = LEAST(100, GREATEST(0, mood_value + ?)),
         energy_value = LEAST(100, GREATEST(0, energy_value + ?))
         WHERE id = ?`,
        [item.effect_mood || 0, item.effect_energy || 0, fortune.id]
      );
    }
    
    res.json({
      message: 'Purchase successful',
      item: item.name,
      remainingCoins: fortune.coin_balance - item.price
    });
  } catch (err) {
    console.error('Buy error:', err);
    res.status(500).json({ error: 'Purchase failed' });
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