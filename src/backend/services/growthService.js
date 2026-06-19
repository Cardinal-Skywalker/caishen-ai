/**
 * Growth Service - 养成系统核心逻辑
 * - 金币/亲密度 经济
 * - 任务自动推进
 * - 成就自动授予
 * - 财运风格 / 人设 / 称号 计算
 * - 行为分类 → 性格漂移
 */

const db = global.db;

// ============================================================
// 财运风格 (Fortune Style) - 由 fortune_rating 推导
// ============================================================
const FORTUNE_STYLES = [
  { min: 0,   max: 30,  code: 'conservative', name: '谨慎型',
    description: '财运偏稳，不冒进。建议以储蓄为主，避免高风险投资。',
    catchphrase: '稳扎稳打，积少成多' },
  { min: 30,  max: 60,  code: 'stable',       name: '稳健型',
    description: '财运中正，攻守兼备。适合长期价值投资。',
    catchphrase: '细水长流，福报自来' },
  { min: 60,  max: 80,  code: 'balanced',     name: '平衡型',
    description: '财运灵活，可攻可守。宜多元化配置。',
    catchphrase: '进退有度，财自亨通' },
  { min: 80,  max: 100, code: 'aggressive',   name: '激进型',
    description: '财运旺盛，敢闯敢拼。短线机会大，注意风控。',
    catchphrase: '财星高照，大胆前行' }
];

const getFortuneStyle = (fortuneRating) => {
  const v = Number(fortuneRating) || 50;
  return FORTUNE_STYLES.find(s => v >= s.min && v < s.max) || FORTUNE_STYLES[1];
};

// ============================================================
// 称号 (Title) - 由严肃度/亲和度 组合推导
// ============================================================
const getTitle = (seriousness, affinity) => {
  const s = Number(seriousness) || 80;
  const a = Number(affinity) || 20;
  if (s > 70 && a < 30) return { code: 'majestic',  name: '威严天尊',  desc: '高高在上，不怒自威' };
  if (s > 70 && a >= 30 && a <= 70) return { code: 'loving_stern', name: '外冷内热', desc: '嘴上严厉，心里护短' };
  if (s > 70 && a > 70) return { code: 'gentle_iron', name: '傲娇护短', desc: '表面高冷，实则温柔' };
  if (s < 30 && a < 30) return { code: 'cold_tongue', name: '高冷毒舌', desc: '毒舌但不伤人' };
  if (s < 30 && a >= 30 && a <= 70) return { code: 'free_spirit', name: '潇洒随性', desc: '不拘一格' };
  if (s < 30 && a > 70) return { code: 'cute',     name: '亲和萌神',  desc: '粘人可爱，亲和力满分' };
  return { code: 'balanced', name: '平衡之道',  desc: '严肃亲和，阴阳调和' };
};

// ============================================================
// 行为关键词分类 - 用于自动性格漂移
// ============================================================
const classifyMessage = (text) => {
  if (!text) return null;
  const t = String(text);
  // 求财 / 投资 / 工作
  if (/(求财|财运|股票|基金|投资|理财|涨薪|加薪|生意|创业|项目|赚钱|中奖)/.test(t)) return 'financial_consult';
  // 情感倾诉
  if (/(累|哭|难过|伤心|委屈|失眠|孤独|寂寞|焦虑|压力|心情|抑郁|分手|失恋)/.test(t)) return 'emotional_vent';
  // 调侃
  if (/(哈哈|呵呵|嘻嘻|笑死|搞笑|段子|梗|逗|皮|沙雕|嘿嘿|吼吼)/.test(t)) return 'joke';
  // 恭敬
  if (/(请财神|请财神爷|请大神|求财神|劳烦|烦请|请大人|请指点|请赐教)/.test(t)) return 'respectful';
  // 抱怨 / 骂
  if (/(骗子|骗人|废物|没用|滚|傻|蠢|笨|垃圾)/.test(t)) return 'scold';
  // 夸
  if (/(厉害|牛逼|威武|666|赞|棒|真好|太棒|爱了|爱你|最喜欢|好厉害)/.test(t)) return 'praise';
  return null;
};

// 性格漂移规则
const PERSONALITY_DRIFT = {
  respectful:        { seriousness: 0.5,  affinity: 0.2, fortune_rating: 0 },
  casual:            { seriousness: -0.5, affinity: 0.3, fortune_rating: 0 },
  financial_consult: { seriousness: 0,    affinity: -0.1, fortune_rating: 0.5 },
  emotional_vent:    { seriousness: -0.3, affinity: 0.5, fortune_rating: -0.3 },
  joke:              { seriousness: -0.8, affinity: 0.5, fortune_rating: 0 },
  praise:            { seriousness: 0,    affinity: 0.4, fortune_rating: 0 },
  scold:             { seriousness: 0.2,  affinity: -0.5, fortune_rating: 0 },
  gift:              { seriousness: 0,    affinity: 0.3, fortune_rating: 0 }
};

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

// ============================================================
// 任务模板
// ============================================================
// 每日任务模板 - 7 种
// ============================================================
const DAILY_TASK_TEMPLATES = [
  { code: 'chat_count',    title: '与财神对话',       description: '与财神交流消息',       target: 5,   reward: 50,  action_key: 'chat' },
  { code: 'feed_count',    title: '投喂财神',         description: '完成一次喂食',         target: 1,   reward: 30,  action_key: 'feed' },
  { code: 'diary_read',    title: '阅读今日日记',     description: '打开一封日记',         target: 1,   reward: 20,  action_key: 'diary' },
  { code: 'checkin_daily', title: '每日签到',         description: '完成一次每日签到',     target: 1,   reward: 25,  action_key: 'checkin' },
  { code: 'feed_3',        title: '投喂3次',          description: '今日累计投喂3次',     target: 3,   reward: 40,  action_key: 'feed' },
  { code: 'chat_long',     title: '深度对话1次',      description: '发送超过20字的消息',   target: 1,   reward: 30,  action_key: 'chat_long' },
  { code: 'interact_10',   title: '互动10次',         description: '今日累计互动10次',     target: 10,  reward: 60,  action_key: 'any' }
];

// ============================================================
// 每周任务模板 - 7 种
// ============================================================
const WEEKLY_TASK_TEMPLATES = [
  { code: 'chat_weekly',        title: '累计对话30条',     description: '本周共发送30条消息',     target: 30,  reward: 200, action_key: 'chat' },
  { code: 'interaction_weekly', title: '互动15次',         description: '任意互动（对话/喂食/送礼）', target: 15, reward: 150, action_key: 'any' },
  { code: 'mood_high',          title: '心情保持80+',      description: '累计心情保持80+共3天',  target: 3,   reward: 300, action_key: 'mood' },
  { code: 'coins_save',         title: '积攒500金币',      description: '累计获得500金币',       target: 500, reward: 100, action_key: 'coin' },
  { code: 'feed_weekly',        title: '累计喂食10次',     description: '本周累计喂食10次',     target: 10,  reward: 150, action_key: 'feed' },
  { code: 'chat_100',          title: '累计对话100条',    description: '本周累计对话100条',     target: 100, reward: 400, action_key: 'chat' },
  { code: 'diaries_weekly',    title: '阅读日记5篇',      description: '本周阅读日记5篇',       target: 5,   reward: 100, action_key: 'diary' }
];

// ============================================================
// 成就模板 - 6 种
// ============================================================
const ACHIEVEMENT_TEMPLATES = [
  { code: 'first_chat',    name: '初次相遇',  description: '完成首次对话',       icon: '🌟', target: 1,    metric: 'chat_count' },
  { code: 'streak_7',      name: '话匣子',    description: '连续对话7天',        icon: '💬', target: 7,    metric: 'chat_streak' },
  { code: 'intimacy_50',   name: '亲密无间',  description: '亲密度达到50',       icon: '🥰', target: 50,   metric: 'intimacy' },
  { code: 'coins_1000',    name: '小富翁',    description: '获得1000金币',       icon: '💰', target: 1000, metric: 'coins_total' },
  { code: 'diaries_10',    name: '记录者',    description: '阅读10篇日记',       icon: '📔', target: 10,   metric: 'diary_count' },
  { code: 'all_done',      name: '风云人物',  description: '解锁全部成就',       icon: '🏆', target: 5,    metric: 'achievement_count' }
];

// ============================================================
// 工具: 获取 fortune
// ============================================================
const getFortune = async (userId) => {
  const [rows] = await db.execute(
    `SELECT f.*, c.seriousness, c.affinity, c.fortune_rating, c.catchphrase
     FROM fortunes f LEFT JOIN characters c ON c.fortune_id = f.id
     WHERE f.user_id = ?`,
    [userId]
  );
  return rows[0] || null;
};

// ============================================================
// 工具: 任务进度自增
// ============================================================
const incrementTaskProgress = async (fortuneId, actionKey, amount = 1) => {
  // 查找所有未完成的 daily/weekly 任务
  const [tasks] = await db.execute(
    `SELECT id, title, progress_target, progress_current FROM user_tasks
     WHERE fortune_id = ? AND is_completed = 0
       AND expires_at > NOW()
       AND task_type IN ('daily', 'weekly')`,
    [fortuneId]
  );

  const allTemplates = [...DAILY_TASK_TEMPLATES, ...WEEKLY_TASK_TEMPLATES];
  const titleToAction = new Map(allTemplates.map(t => [t.title, t.action_key]));

  const touched = [];
  for (const t of tasks) {
    const tplAction = titleToAction.get(t.title);
    // 任务匹配方式：标题对应的 action_key 与传入 actionKey 相同，或者模板为 'any' 通配
    if (tplAction !== actionKey && tplAction !== 'any') continue;

    // 应用进度
    const newProgress = Math.min(t.progress_target, t.progress_current + amount);
    if (newProgress !== t.progress_current) {
      await db.execute(
        'UPDATE user_tasks SET progress_current = ? WHERE id = ?',
        [newProgress, t.id]
      );
      touched.push({ id: t.id, title: t.title, progress: newProgress, target: t.progress_target });
      if (newProgress >= t.progress_target) {
        const completed = await autoCompleteTask(t.id);
        if (completed) touched[touched.length - 1].completed = true;
      }
    }
  }
  return touched;
};

// ============================================================
// 自动完成任务并发放奖励
// ============================================================
const autoCompleteTask = async (taskId) => {
  const [tasks] = await db.execute(
    'SELECT * FROM user_tasks WHERE id = ? AND is_completed = 0',
    [taskId]
  );
  if (tasks.length === 0) return null;
  const task = tasks[0];
  await db.execute(
    'UPDATE user_tasks SET is_completed = 1, completed_at = NOW() WHERE id = ?',
    [taskId]
  );

  if (task.reward_coins > 0) {
    await db.execute(
      'UPDATE fortunes SET coin_balance = coin_balance + ?, intimacy_value = intimacy_value + 5 WHERE id = ?',
      [task.reward_coins, task.fortune_id]
    );
  }
  await db.execute(
    'UPDATE fortunes SET mood_value = LEAST(100, mood_value + 5) WHERE id = ?',
    [task.fortune_id]
  );

  return {
    task_id: taskId,
    title: task.title,
    reward_coins: task.reward_coins,
    intimacy_gained: 5,
    mood_gained: 5
  };
};

// ============================================================
// 任务生成
// ============================================================
const ensureDailyTasks = async (fortuneId) => {
  // 清掉过期的
  await db.execute(
    'DELETE FROM user_tasks WHERE fortune_id = ? AND expires_at < NOW()',
    [fortuneId]
  );
  // 看看今天是否已有
  const [existing] = await db.execute(
    `SELECT COUNT(*) AS cnt FROM user_tasks
     WHERE fortune_id = ? AND task_type = 'daily'
       AND DATE(created_at) = CURDATE()`,
    [fortuneId]
  );
  if (existing[0].cnt > 0) return false;

  // 当日 23:59:59 过期
  const expiresAt = new Date();
  expiresAt.setHours(23, 59, 59, 999);

  for (const t of DAILY_TASK_TEMPLATES) {
    await db.execute(
      `INSERT INTO user_tasks (fortune_id, task_type, title, description, reward_coins, progress_target, progress_current, expires_at)
       VALUES (?, 'daily', ?, ?, ?, ?, 0, ?)`,
      [fortuneId, t.title, t.description, t.reward, t.target, expiresAt]
    );
  }
  return true;
};

const ensureWeeklyTasks = async (fortuneId) => {
  // 周一 0 点过期（自然周）
  const now = new Date();
  const dayOfWeek = now.getDay() || 7; // 周日=0，转为7
  const daysToNextMonday = 8 - dayOfWeek; // 距离下周一
  const nextMonday = new Date(now);
  nextMonday.setDate(now.getDate() + daysToNextMonday);
  nextMonday.setHours(0, 0, 0, 0);

  // 检查本周是否已生成
  const [existing] = await db.execute(
    `SELECT COUNT(*) AS cnt FROM user_tasks
     WHERE fortune_id = ? AND task_type = 'weekly'
       AND YEARWEEK(created_at, 1) = YEARWEEK(CURDATE(), 1)`,
    [fortuneId]
  );
  if (existing[0].cnt > 0) return false;

  for (const t of WEEKLY_TASK_TEMPLATES) {
    await db.execute(
      `INSERT INTO user_tasks (fortune_id, task_type, title, description, reward_coins, progress_target, progress_current, expires_at)
       VALUES (?, 'weekly', ?, ?, ?, ?, 0, ?)`,
      [fortuneId, t.title, t.description, t.reward, t.target, nextMonday]
    );
  }
  return true;
};

// ============================================================
// 成就检查
// ============================================================
const checkAchievements = async (fortuneId, userId) => {
  const granted = [];
  const fortune = await getFortune(userId);
  if (!fortune) return granted;

  // 获取已有成就
  const [existing] = await db.execute(
    'SELECT code FROM achievements WHERE fortune_id = ?',
    [fortuneId]
  );
  const existingCodes = new Set(existing.map(r => r.code));

  for (const tpl of ACHIEVEMENT_TEMPLATES) {
    if (existingCodes.has(tpl.code)) continue;

    let achieved = false;
    if (tpl.metric === 'chat_count') {
      const [r] = await db.execute(
        "SELECT COUNT(*) AS c FROM interactions WHERE fortune_id = ? AND interaction_type = 'chat'",
        [fortuneId]
      );
      achieved = r[0].c >= tpl.target;
    } else if (tpl.metric === 'chat_streak') {
      // 简化为"今日+过去 6 天 都有 chat 交互"
      const [r] = await db.execute(
        `SELECT DISTINCT DATE(created_at) AS d FROM interactions
         WHERE fortune_id = ? AND interaction_type = 'chat'
         ORDER BY d DESC LIMIT 7`,
        [fortuneId]
      );
      if (r.length >= 7) {
        const dates = r.map(x => x.d);
        const today = new Date();
        let streak = 1;
        for (let i = 1; i < 7; i++) {
          const expected = new Date(today);
          expected.setDate(today.getDate() - i);
          const expectedStr = expected.toISOString().slice(0, 10);
          if (dates.includes(expectedStr)) streak++;
          else break;
        }
        achieved = streak >= 7;
      }
    } else if (tpl.metric === 'intimacy') {
      achieved = (fortune.intimacy_value || 0) >= tpl.target;
    } else if (tpl.metric === 'coins_total') {
      // 当前余额视为累计（没有单独累计字段）。如果重置则历史丢失，但满足"已获得"
      achieved = (fortune.coin_balance || 0) >= tpl.target;
    } else if (tpl.metric === 'diary_count') {
      const [r] = await db.execute(
        "SELECT COUNT(*) AS c FROM diaries WHERE fortune_id = ?",
        [fortuneId]
      );
      achieved = r[0].c >= tpl.target;
    } else if (tpl.metric === 'achievement_count') {
      // 还需要授予前 5 个 - 此处继续（递归检查）
      achieved = false;
    }

    if (achieved) {
      // 查找成就奖励
      const coinReward = tpl.code === 'first_chat' ? 0 :
                         tpl.code === 'intimacy_50' ? 100 :
                         tpl.code === 'coins_1000' ? 0 :
                         tpl.code === 'diaries_10' ? 50 : 30;
      await db.execute(
        `INSERT INTO achievements (fortune_id, code, name, description, icon, reward_coins, unlocked_at)
         VALUES (?, ?, ?, ?, ?, ?, NOW())`,
        [fortuneId, tpl.code, tpl.name, tpl.description, tpl.icon, coinReward]
      );
      if (coinReward > 0) {
        await db.execute(
          'UPDATE fortunes SET coin_balance = coin_balance + ? WHERE id = ?',
          [coinReward, fortuneId]
        );
      }
      granted.push({ code: tpl.code, name: tpl.name, icon: tpl.icon, reward: coinReward });
    }
  }
  return granted;
};

// ============================================================
// 行为事件 - 由 chat/feed/diary/checkin 等调用
// ============================================================
const recordEvent = async (userId, event) => {
  // event = { type: 'chat'|'feed'|'sleep'|'diary_read'|'gift'|'checkin', text?, moodDelta?, intimacyDelta?, coinDelta? }
  const fortune = await getFortune(userId);
  if (!fortune) return null;

  // 确保今日/本周任务存在（即使没访问过 dashboard）
  await ensureDailyTasks(fortune.id);
  await ensureWeeklyTasks(fortune.id);

  // 默认奖励
  const REWARDS = {
    chat:       { coins: 5,   intimacy: 10, mood: 5  },
    feed:       { coins: 0,   intimacy: 3,  mood: 15 },
    sleep:      { coins: 0,   intimacy: 0,  mood: 5  },
    wake:       { coins: 0,   intimacy: 0,  mood: 0  },
    diary_read: { coins: 0,   intimacy: 2,  mood: 3  },
    gift:       { coins: 0,   intimacy: 15, mood: 25 },
    checkin:    { coins: 20,  intimacy: 2,  mood: 5  }
  };
  const reward = REWARDS[event.type] || { coins: 0, intimacy: 0, mood: 0 };

  // 应用奖励
  await db.execute(
    `UPDATE fortunes SET
       coin_balance = coin_balance + ?,
       intimacy_value = intimacy_value + ?,
       mood_value = LEAST(100, GREATEST(0, mood_value + ?)),
       last_interaction_at = NOW()
     WHERE id = ?`,
    [reward.coins, reward.intimacy, reward.mood, fortune.id]
  );

  // 记录到 interactions（行为流水）
  await db.execute(
    `INSERT INTO interactions (fortune_id, interaction_type, mood_change, energy_change, intimacy_change, coin_change, details)
     VALUES (?, ?, ?, 0, ?, ?, ?)`,
    [fortune.id, event.type, reward.mood, reward.intimacy, reward.coins, JSON.stringify({ text: event.text || null })]
  );

  // 推进任务进度
  const actionKey = event.type === 'diary_read' ? 'diary' :
                    event.type === 'feed' ? 'feed' :
                    event.type === 'checkin' ? 'any' :
                    event.type === 'gift' ? 'any' : 'chat';
  const progressedTasks = await incrementTaskProgress(fortune.id, actionKey, 1);

  // 长消息特殊处理（> 20 字）
  if (event.type === 'chat' && event.text && event.text.length > 20) {
    await incrementTaskProgress(fortune.id, 'chat_long', 1);
  }

  // 性格漂移 - 仅对 chat
  let drift = null;
  if (event.type === 'chat' && event.text) {
    const cls = classifyMessage(event.text);
    if (cls) {
      const change = PERSONALITY_DRIFT[cls];
      await db.execute(
        `INSERT INTO character_drifts (fortune_id, drift_type, seriousness_change, affinity_change, fortune_rating_change)
         VALUES (?, ?, ?, ?, ?)`,
        [fortune.id, cls, change.seriousness, change.affinity, change.fortune_rating]
      );
      await db.execute(
        `UPDATE characters
         SET seriousness = LEAST(100, GREATEST(0, seriousness + ?)),
             affinity = LEAST(100, GREATEST(0, affinity + ?)),
             fortune_rating = LEAST(100, GREATEST(0, fortune_rating + ?)),
             last_updated = NOW()
         WHERE fortune_id = ?`,
        [change.seriousness, change.affinity, change.fortune_rating, fortune.id]
      );
      drift = { type: cls, ...change };
    }
  }

  // 检查成就
  const achievements = await checkAchievements(fortune.id, userId);

  // 返回新状态
  const updated = await getFortune(userId);
  return {
    reward,
    new_balance: {
      coins: updated.coin_balance,
      intimacy: updated.intimacy_value,
      mood: updated.mood_value
    },
    progressed_tasks: progressedTasks,
    drift,
    new_achievements: achievements
  };
};

// ============================================================
// 30 天漂移时间线
// ============================================================
const toDateKey = (val) => {
  if (!val) return '';
  if (val instanceof Date) {
    // Use local time components to avoid timezone shift from toISOString
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  // Mysql2 may return "YYYY-MM-DD" string for DATE columns
  return String(val).slice(0, 10);
};

const getDriftTimeline = async (fortuneId, days = 30) => {
  const [rows] = await db.execute(
    `SELECT DATE(created_at) AS d,
            COUNT(*) AS c
     FROM character_drifts
     WHERE fortune_id = ? AND created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
     GROUP BY DATE(created_at)
     ORDER BY d`,
    [fortuneId, days]
  );
  const map = new Map(rows.map(r => [toDateKey(r.d), r]));
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = toDateKey(d);
    const r = map.get(key);
    out.push({
      date: `${d.getMonth() + 1}/${d.getDate()}`,
      iso: key,
      has_activity: !!(r && r.c > 0),
      interactions: r?.c || 0
    });
  }
  return out;
};

module.exports = {
  FORTUNE_STYLES,
  DAILY_TASK_TEMPLATES,
  WEEKLY_TASK_TEMPLATES,
  ACHIEVEMENT_TEMPLATES,
  getFortuneStyle,
  getTitle,
  classifyMessage,
  PERSONALITY_DRIFT,
  clamp,
  getFortune,
  ensureDailyTasks,
  ensureWeeklyTasks,
  autoCompleteTask,
  incrementTaskProgress,
  checkAchievements,
  recordEvent,
  getDriftTimeline
};
