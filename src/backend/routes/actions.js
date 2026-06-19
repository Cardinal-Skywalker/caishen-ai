/**
 * 财神AI玩偶 - 动作行为API
 * 喂食/睡觉/唤醒/送礼 接口
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const growth = require('../services/growthService');

// Auth middleware (consistent with chat/llm routes)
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

// ===== 常量定义 =====
const FEED_ENERGY_GAIN = 20;
const FEED_MOOD_GAIN = 5;
const MAX_FREE_FEEDS = 3;
const FEED_COOLDOWN_HOURS = 4;

const SLEEP_FULL_HOURS = 8;
const SLEEP_COOLDOWN_HOURS = 16;
const WAKE_ENERGY_PERCENT = 50;

// ===== 数据库表名 =====
const ACTION_TABLE = 'user_actions';

// ===== 确保表存在 =====
async function ensureTables() {
  const db = global.db;
  try {
    // 创建 user_actions 表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS ${ACTION_TABLE} (
        id INT PRIMARY KEY AUTO_INCREMENT,
        user_id INT NOT NULL UNIQUE,
        feed_count INT DEFAULT 0,
        last_feed_time DATETIME,
        sleep_start_time DATETIME,
        last_sleep_time DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 创建 gift_history 表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS gift_history (
        id INT PRIMARY KEY AUTO_INCREMENT,
        user_id INT NOT NULL,
        item_id INT NOT NULL,
        item_name VARCHAR(100),
        price INT DEFAULT 0,
        gifted_at DATETIME DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    console.log('[Actions] Tables ensured: user_actions, gift_history');
  } catch (err) {
    console.error('[Actions] Table creation error:', err.message);
  }
}

// 启动时初始化表
ensureTables();

// ===== 初始化用户动作数据 =====
async function initUserActions(userId) {
  const db = global.db;
  try {
    await db.execute(
      `INSERT INTO ${ACTION_TABLE} (user_id, feed_count, last_feed_time, sleep_start_time, last_sleep_time, created_at, updated_at)
       VALUES (?, 0, NULL, NULL, NULL, NOW(), NOW())
       ON DUPLICATE KEY UPDATE updated_at = NOW()`,
      [userId]
    );
  } catch (err) {
    console.error('Init user actions error:', err);
  }
}

// ===== 获取当前用户动作状态 =====
router.get('/status', authenticate, async (req, res) => {
  const userId = req.userId;

  try {
    const db = global.db;
    await initUserActions(userId);

    const [rows] = await db.execute(
      `SELECT * FROM ${ACTION_TABLE} WHERE user_id = ?`,
      [userId]
    );

    if (rows.length === 0) {
      return res.json({
        feed_count: 0,
        last_feed_time: null,
        last_feed_available: true,
        sleep_start_time: null,
        sleep_active: false,
        remaining_sleep_hours: 0,
        remaining_feed_cooldown_hours: 0
      });
    }

    const action = rows[0];
    const now = new Date();

    // 计算喂食冷却
    let lastFeedAvailable = true;
    let remainingFeedCooldownHours = 0;
    if (action.last_feed_time) {
      const lastFeed = new Date(action.last_feed_time);
      const hoursSinceLastFeed = (now - lastFeed) / (1000 * 60 * 60);
      if (hoursSinceLastFeed < FEED_COOLDOWN_HOURS) {
        remainingFeedCooldownHours = Math.ceil(FEED_COOLDOWN_HOURS - hoursSinceLastFeed);
        lastFeedAvailable = false;
      }
    }

    // 计算睡眠状态
    let sleepActive = false;
    let remainingSleepHours = 0;
    if (action.sleep_start_time) {
      const sleepStart = new Date(action.sleep_start_time);
      const hoursSinceSleepStart = (now - sleepStart) / (1000 * 60 * 60);
      remainingSleepHours = Math.max(0, SLEEP_FULL_HOURS - hoursSinceSleepStart);
      sleepActive = remainingSleepHours > 0;
    }

    res.json({
      feed_count: action.feed_count || 0,
      max_free_feeds: MAX_FREE_FEEDS,
      last_feed_time: action.last_feed_time,
      last_feed_available: lastFeedAvailable,
      sleep_start_time: action.sleep_start_time,
      last_sleep_time: action.last_sleep_time,
      sleep_active: sleepActive,
      remaining_sleep_hours: Math.round(remainingSleepHours * 10) / 10,
      remaining_feed_cooldown_hours: remainingFeedCooldownHours
    });
  } catch (err) {
    console.error('Get action status error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ===== 执行喂食动作 =====
router.post('/feed', authenticate, async (req, res) => {
  const userId = req.userId;

  try {
    const db = global.db;
    await initUserActions(userId);

    // 获取当前状态
    const [rows] = await db.execute(
      `SELECT feed_count, last_feed_time FROM ${ACTION_TABLE} WHERE user_id = ?`,
      [userId]
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: 'User actions not initialized' });
    }

    const action = rows[0];
    const now = new Date();

    // 检查免费次数
    const isFree = action.feed_count < MAX_FREE_FEEDS;

    // 检查冷却（如果是付费喂食）
    let canFeed = true;
    let message = '';

    if (!isFree) {
      // 付费喂食，检查冷却时间
      if (action.last_feed_time) {
        const lastFeed = new Date(action.last_feed_time);
        const hoursSinceLastFeed = (now - lastFeed) / (1000 * 60 * 60);
        if (hoursSinceLastFeed < FEED_COOLDOWN_HOURS) {
          canFeed = false;
          const remainingHours = Math.ceil(FEED_COOLDOWN_HOURS - hoursSinceLastFeed);
          message = `喂食冷却中，还需等待 ${remainingHours} 小时`;
        }
      }
    }

    if (!canFeed) {
      return res.status(400).json({ error: message, cooldown: true });
    }

    // 消耗金币（如果超过免费次数）
    let coinCost = 0;
    let isPaidFeed = false;
    if (!isFree) {
      coinCost = 50;
      isPaidFeed = true;
      // 扣除金币
      const [fortuneRows] = await db.execute(
        'SELECT id, coin_balance FROM fortunes WHERE user_id = ?',
        [userId]
      );
      if (fortuneRows.length === 0) return res.status(404).json({ error: 'Fortune not found' });
      if (fortuneRows[0].coin_balance < coinCost) {
        return res.status(400).json({ error: '金币不足' });
      }
      await db.execute(
        'UPDATE fortunes SET coin_balance = coin_balance - ? WHERE id = ?',
        [coinCost, fortuneRows[0].id]
      );
    }

    // 更新数据库
    const newFeedCount = isFree ? action.feed_count + 1 : action.feed_count;
    await db.execute(
      `UPDATE ${ACTION_TABLE} SET
        feed_count = ?,
        last_feed_time = NOW(),
        updated_at = NOW()
       WHERE user_id = ?`,
      [newFeedCount, userId]
    );

    // 触发养成系统：喂食奖励（心情+15，亲密度+3）+ 任务自动推进 + 成就检查
    const growthResult = await growth.recordEvent(userId, { type: 'feed' });

    res.json({
      success: true,
      action: 'feed',
      energy_gained: FEED_ENERGY_GAIN,
      mood_gained: FEED_MOOD_GAIN,
      is_free: isFree,
      is_paid: isPaidFeed,
      coin_cost: coinCost,
      feed_count_remaining: MAX_FREE_FEEDS - newFeedCount,
      message: isFree ? '喂食成功！财神饱饱的~' : '付费喂食成功！',
      growth: growthResult ? {
        coins_gained: growthResult.reward.coins,
        intimacy_gained: growthResult.reward.intimacy,
        mood_gained: growthResult.reward.mood,
        new_balance: growthResult.new_balance,
        new_achievements: growthResult.new_achievements
      } : null
    });
  } catch (err) {
    console.error('Feed action error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ===== 进入睡眠模式 =====
router.post('/sleep', authenticate, async (req, res) => {
  const userId = req.userId;

  try {
    const db = global.db;
    await initUserActions(userId);

    // 检查当前睡眠状态
    const [rows] = await db.execute(
      `SELECT sleep_start_time, last_sleep_time FROM ${ACTION_TABLE} WHERE user_id = ?`,
      [userId]
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: 'User actions not initialized' });
    }

    const action = rows[0];
    const now = new Date();

    // 检查是否已在睡眠中
    if (action.sleep_start_time) {
      const sleepStart = new Date(action.sleep_start_time);
      const hoursSinceSleepStart = (now - sleepStart) / (1000 * 60 * 60);
      if (hoursSinceSleepStart < SLEEP_FULL_HOURS) {
        const remainingHours = SLEEP_FULL_HOURS - hoursSinceSleepStart;
        return res.status(400).json({
          error: `正在睡眠中，还需等待 ${Math.round(remainingHours * 10) / 10} 小时醒来`,
          sleep_active: true,
          remaining_hours: Math.round(remainingHours * 10) / 10
        });
      }
    }

    // 检查上次睡眠冷却
    if (action.last_sleep_time) {
      const lastSleep = new Date(action.last_sleep_time);
      const hoursSinceLastSleep = (now - lastSleep) / (1000 * 60 * 60);
      if (hoursSinceLastSleep < SLEEP_COOLDOWN_HOURS) {
        const remainingHours = Math.ceil(SLEEP_COOLDOWN_HOURS - hoursSinceLastSleep);
        return res.status(400).json({
          error: `近期刚睡过，还需等待 ${remainingHours} 小时才能再次入睡`,
          cooldown: true,
          remaining_hours: remainingHours
        });
      }
    }

    // 开始睡眠
    await db.execute(
      `UPDATE ${ACTION_TABLE} SET
        sleep_start_time = NOW(),
        updated_at = NOW()
       WHERE user_id = ?`,
      [userId]
    );

    // TODO: 设置低功耗模式通知硬件

    res.json({
      success: true,
      action: 'sleep',
      full_energy_at_hours: SLEEP_FULL_HOURS,
      message: '晚安~我要开始睡觉了，8小时后精神饱满地回来！'
    });
  } catch (err) {
    console.error('Sleep action error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ===== 提前唤醒 =====
router.post('/wake', authenticate, async (req, res) => {
  const userId = req.userId;

  try {
    const db = global.db;
    await initUserActions(userId);

    // 检查是否在睡眠中
    const [rows] = await db.execute(
      `SELECT sleep_start_time FROM ${ACTION_TABLE} WHERE user_id = ?`,
      [userId]
    );

    if (rows.length === 0 || !rows[0].sleep_start_time) {
      return res.status(400).json({ error: '当前没有在睡眠中' });
    }

    const action = rows[0];
    const now = new Date();
    const sleepStart = new Date(action.sleep_start_time);
    const hoursSinceSleepStart = (now - sleepStart) / (1000 * 60 * 60);

    if (hoursSinceSleepStart >= SLEEP_FULL_HOURS) {
      // 已经睡够了，不需要唤醒
      return res.json({
        success: true,
        action: 'wake',
        already_full_energy: true,
        message: '已经睡醒了~精神满满！'
      });
    }

    // 计算唤醒获得的精力
    const energyPercent = Math.min(WAKE_ENERGY_PERCENT, Math.round(hoursSinceSleepStart / SLEEP_FULL_HOURS * 100));
    const energyGained = Math.round(100 / SLEEP_FULL_HOURS * hoursSinceSleepStart);

    // 清除睡眠状态，并记录最后睡眠时间
    await db.execute(
      `UPDATE ${ACTION_TABLE} SET
        sleep_start_time = NULL,
        last_sleep_time = NOW(),
        updated_at = NOW()
       WHERE user_id = ?`,
      [userId]
    );

    // 触发成长事件：唤醒（心情微调）
    const growthResult = await growth.recordEvent(userId, { type: 'wake' });

    res.json({
      success: true,
      action: 'wake',
      energy_gained: energyPercent,
      full_hours_waited: Math.round(hoursSinceSleepStart * 10) / 10,
      message: `提前唤醒了！获得 ${energyPercent}% 的精力，下次别这么早叫我~`,
      growth: growthResult ? {
        new_balance: growthResult.new_balance,
        new_achievements: growthResult.new_achievements
      } : null
    });
  } catch (err) {
    console.error('Wake action error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ===== 获取礼物列表 =====
router.get('/gift/items', async (req, res) => {
  try {
    const db = global.db;

    // 查询商店物品（可作为礼物送出）
    const [rows] = await db.execute(
      `SELECT id, name, description, price, image_url, category
       FROM shop_items
       WHERE is_active = 1 AND category IN ('food', 'toy', 'accessory', 'clothing')
       ORDER BY price ASC`
    );

    res.json({
      success: true,
      items: rows.map(item => ({
        id: item.id,
        name: item.name,
        description: item.description,
        price: item.price,
        image: item.image_url,
        category: item.category
      }))
    });
  } catch (err) {
    console.error('Get gift items error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ===== 送礼动作 =====
router.post('/gift', authenticate, async (req, res) => {
  const userId = req.userId;
  const itemId = req.body.item_id;

  if (!itemId) {
    return res.status(400).json({ error: '请选择要送出的礼物' });
  }

  try {
    const db = global.db;

    // 查找物品
    const [items] = await db.execute(
      `SELECT * FROM shop_items WHERE id = ? AND is_active = 1`,
      [itemId]
    );

    if (items.length === 0) {
      return res.status(400).json({ error: '礼物不存在' });
    }

    const item = items[0];

    // 初始化用户动作记录，用于追踪收到的礼物
    await initUserActions(userId);

    // 记录礼物赠送历史
    await db.execute(
      `INSERT INTO gift_history (user_id, item_id, item_name, price, gifted_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [userId, itemId, item.name, item.price]
    );

    // TODO: 扣除金币
    // TODO: 增加心情/亲密度

    res.json({
      success: true,
      action: 'gift',
      item: {
        id: item.id,
        name: item.name,
        description: item.description,
        image: item.image_url
      },
      price: item.price,
      message: `收到${item.name}很开心！谢谢主人~`
    });
  } catch (err) {
    console.error('Gift action error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;