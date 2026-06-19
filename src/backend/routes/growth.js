/**
 * Growth Routes - 养成系统综合数据接口
 * 一次性返回成长页面所需的全部数据
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const growth = require('../services/growthService');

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

// 一次性拉取养成页面所有数据
router.get('/dashboard', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const fortune = await growth.getFortune(req.userId);
    if (!fortune) return res.status(404).json({ error: 'Fortune not found' });

    // 自动生成今日/本周任务
    await growth.ensureDailyTasks(fortune.id);
    await growth.ensureWeeklyTasks(fortune.id);

    // 拉取任务
    const [dailyTasks] = await db.execute(
      `SELECT id, title, description, reward_coins, progress_current, progress_target, is_completed, expires_at
       FROM user_tasks
       WHERE fortune_id = ? AND task_type = 'daily' AND expires_at > NOW()
       ORDER BY id`,
      [fortune.id]
    );
    const [weeklyTasks] = await db.execute(
      `SELECT id, title, description, reward_coins, progress_current, progress_target, is_completed, expires_at
       FROM user_tasks
       WHERE fortune_id = ? AND task_type = 'weekly' AND expires_at > NOW()
       ORDER BY id`,
      [fortune.id]
    );

    // 拉取成就（已解锁 + 全部模板）
    const [unlocked] = await db.execute(
      'SELECT code, name, description, icon, reward_coins, unlocked_at FROM achievements WHERE fortune_id = ?',
      [fortune.id]
    );
    const unlockedMap = new Map(unlocked.map(a => [a.code, a]));
    const achievements = growth.ACHIEVEMENT_TEMPLATES.map(tpl => {
      const u = unlockedMap.get(tpl.code);
      return {
        code: tpl.code,
        name: tpl.name,
        description: tpl.description,
        icon: tpl.icon,
        unlocked: !!u,
        reward: u?.reward_coins || 0,
        unlocked_at: u?.unlocked_at || null
      };
    });

    // 漂移时间线（30 天）
    const timeline = await growth.getDriftTimeline(fortune.id, 30);

    // 漂移历史（最近 10 条）
    const [drifts] = await db.execute(
      `SELECT drift_type, seriousness_change, affinity_change, fortune_rating_change, created_at
       FROM character_drifts WHERE fortune_id = ?
       ORDER BY created_at DESC LIMIT 10`,
      [fortune.id]
    );

    // 任务历史（最近 30 条已完成任务）
    const [history] = await db.execute(
      `SELECT id, title, reward_coins, completed_at
       FROM user_tasks
       WHERE fortune_id = ? AND is_completed = 1
       ORDER BY completed_at DESC LIMIT 30`,
      [fortune.id]
    );

    // 推算财运风格、称号
    const style = growth.getFortuneStyle(fortune.fortune_rating);
    const title = growth.getTitle(fortune.seriousness, fortune.affinity);

    // 雷达图 6 维：严肃度/亲和度/财运值/心情/精力/亲密度（归一化到 0-100）
    const radar = [
      { label: '严肃度', value: Number(fortune.seriousness) || 80 },
      { label: '亲和力', value: Number(fortune.affinity) || 20 },
      { label: '财运值', value: Number(fortune.fortune_rating) || 50 },
      { label: '心情',   value: Number(fortune.mood_value) || 60 },
      { label: '精力',   value: Number(fortune.energy_value) || 100 },
      { label: '亲密度', value: Math.min(100, Number(fortune.intimacy_value) || 0) }
    ];

    res.json({
      fortune: {
        id: fortune.id,
        name: fortune.fortune_name,
        title: fortune.fortune_title,
        mood: fortune.mood_value,
        energy: fortune.energy_value,
        intimacy: fortune.intimacy_value,
        coins: fortune.coin_balance,
        relationship_level: fortune.relationship_level,
        fortune_rating: Number(fortune.fortune_rating) || 50,
        seriousness: Number(fortune.seriousness) || 80,
        affinity: Number(fortune.affinity) || 20,
        catchphrase: fortune.catchphrase
      },
      radar,
      persona: {
        title_name: title.name,
        title_desc: title.desc,
        title_code: title.code,
        catchphrase: fortune.catchphrase || style.catchphrase,
        description: style.description,
        fortune_style: style.name,
        fortune_style_code: style.code
      },
      daily_tasks: dailyTasks.map(t => ({
        id: t.id,
        title: t.title,
        description: t.description,
        reward: t.reward_coins,
        progress: t.progress_current,
        target: t.progress_target,
        completed: !!t.is_completed,
        expires_at: t.expires_at
      })),
      weekly_tasks: weeklyTasks.map(t => ({
        id: t.id,
        title: t.title,
        description: t.description,
        reward: t.reward_coins,
        progress: t.progress_current,
        target: t.progress_target,
        completed: !!t.is_completed,
        expires_at: t.expires_at
      })),
      achievements,
      timeline,
      drift_recent: drifts.map(d => ({
        type: d.drift_type,
        seriousness_change: Number(d.seriousness_change),
        affinity_change: Number(d.affinity_change),
        fortune_rating_change: Number(d.fortune_rating_change),
        created_at: d.created_at
      })),
      task_history: history.map(h => ({
        id: h.id,
        title: h.title,
        reward: h.reward_coins,
        completed_at: h.completed_at
      }))
    });
  } catch (err) {
    console.error('Growth dashboard error:', err);
    res.status(500).json({ error: 'Failed to get growth dashboard', detail: err.message });
  }
});

// 完成任务（前端可调，也可由后端自动调用）
router.post('/tasks/:id/complete', authenticate, async (req, res) => {
  try {
    const db = global.db;
    const [fortunes] = await db.execute('SELECT id FROM fortunes WHERE user_id = ?', [req.userId]);
    if (fortunes.length === 0) return res.status(404).json({ error: 'Fortune not found' });

    const [tasks] = await db.execute(
      'SELECT * FROM user_tasks WHERE id = ? AND fortune_id = ? AND is_completed = 0',
      [req.params.id, fortunes[0].id]
    );
    if (tasks.length === 0) return res.status(404).json({ error: 'Task not found or already completed' });

    const t = tasks[0];
    if (t.progress_current < t.progress_target) {
      return res.status(400).json({ error: 'Progress not met', current: t.progress_current, target: t.progress_target });
    }

    const result = await growth.autoCompleteTask(t.id);
    // 检查成就
    const newAch = await growth.checkAchievements(fortunes[0].id, req.userId);
    res.json({ success: true, result, new_achievements: newAch });
  } catch (err) {
    console.error('Task complete error:', err);
    res.status(500).json({ error: 'Failed to complete task' });
  }
});

// 触发一个成长事件（供其他路由调用或前端测试）
router.post('/event', authenticate, async (req, res) => {
  try {
    const { type, text } = req.body;
    if (!type) return res.status(400).json({ error: 'type required' });
    const result = await growth.recordEvent(req.userId, { type, text });
    if (!result) return res.status(404).json({ error: 'Fortune not found' });
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('Growth event error:', err);
    res.status(500).json({ error: 'Failed to record event', detail: err.message });
  }
});

// 获取财运风格
router.get('/fortune-style', authenticate, async (req, res) => {
  try {
    const fortune = await growth.getFortune(req.userId);
    if (!fortune) return res.status(404).json({ error: 'Fortune not found' });
    const style = growth.getFortuneStyle(fortune.fortune_rating);
    const title = growth.getTitle(fortune.seriousness, fortune.affinity);
    res.json({ style, title, all_styles: growth.FORTUNE_STYLES });
  } catch (err) {
    console.error('Fortune style error:', err);
    res.status(500).json({ error: 'Failed' });
  }
});

module.exports = router;
