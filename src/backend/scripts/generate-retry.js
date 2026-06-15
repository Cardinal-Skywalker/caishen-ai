/**
 * Smart retry script:
 * 1. Find all (fortune_code, stage, asset_type) combinations that are missing in DB
 * 2. Generate only those, with retry+backoff for rate limits
 * 3. Run in 2 parallel workers to balance speed vs rate limit
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const https = require('https');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const API_KEY = process.env.MINIMAX_IMAGE_API_KEY;
const API_ENDPOINT = process.env.MINIMAX_API_ENDPOINT || 'https://api.minimaxi.com/v1/image_generation';
const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads', 'fortune');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const FORTUNE_BASE = {
  zhaogongming: 'A cute chibi cartoon Chinese god of wealth, golden robe, holding tiny golden ingot, big head small body, kawaii style, full body',
  bigan:        'A cute chibi cartoon Chinese scholar, green robe, holding tiny scroll, kind round face, kawaii style, full body',
  guanyu:       'A cute chibi cartoon Chinese warrior, green and red war robe, tiny red beard, holding small guandao, kawaii style, full body',
  chairong:     'A cute chibi cartoon Chinese emperor, yellow dragon robe, small jade crown, holding tiny imperial seal, kawaii style, full body',
  wanghai:      'A cute chibi cartoon Chinese merchant, blue and gold robe, holding tiny abacus, cheerful face, kawaii style, full body'
};
const BG_DESCS = {
  palace:   'cute cartoon imperial Chinese palace with golden roofs and red pillars, sparkly clouds',
  mountain: 'cute cartoon mystical floating Chinese island with misty mountains, tiny pine trees',
  cave:     'cute cartoon traditional Chinese fortune temple with tiny golden altar and red lanterns'
};
const COSTUME_DESCS = {
  dragon_robe:   'wearing a cute cartoon imperial Chinese dragon robe with golden dragons on red silk',
  jade_armor:    'wearing a cute cartoon ancient Chinese jade warrior armor with gold accents and tiny red cape',
  imperial_robe: 'wearing a cute cartoon imperial Chinese emperor dragon robe with nine golden dragons on yellow silk'
};
const ACCESSORY_DESCS = {
  golden_whip: 'and holding a cute cartoon small Chinese golden ceremonial whip',
  jade_seal:   'and holding a cute cartoon small Chinese imperial jade seal',
  abacus:      'and holding a cute cartoon small Chinese bronze abacus with golden beads'
};
const STAGE_EVO = {
  1: 'as a cute young chibi apprentice child',
  2: 'as a cute chibi young deity',
  3: 'as a cute chibi adult deity in full regalia',
  4: 'as a cute chibi majestic divine being with golden aura',
  5: 'as a cute chibi ultimate celestial god with cosmic glow'
};
const FORTUNE_CODES = ['zhaogongming', 'bigan', 'guanyu', 'chairong', 'wanghai'];
const STAGES = [1, 2, 3, 4, 5];

function callImageAPI(prompt, maxRetries = 5) {
  return new Promise(async (resolve, reject) => {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const data = JSON.stringify({ model: 'image-01', prompt, aspect_ratio: '1:1', response_format: 'url' });
        const url = new URL(API_ENDPOINT);
        const result = await new Promise((res, rej) => {
          const req = https.request({
            method: 'POST', hostname: url.hostname, path: url.pathname,
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${API_KEY}`, 'Content-Length': Buffer.byteLength(data) }
          }, (r) => {
            let body = '';
            r.on('data', c => body += c);
            r.on('end', () => {
              try {
                const json = JSON.parse(body);
                if (json.base_resp?.status_code === 0) {
                  const u = json.data?.image_urls?.[0] || json.image_url;
                  if (u) return res(u);
                }
                if (json.base_resp?.status_code === 1002) {
                  // Rate limit - reject with special error
                  return rej(new Error('RATE_LIMIT:' + (json.base_resp?.status_msg || '')));
                }
                rej(new Error(`API ${json.base_resp?.status_code}: ${json.base_resp?.status_msg}`));
              } catch (e) { rej(e); }
            });
          });
          req.on('error', rej);
          req.write(data);
          req.end();
        });
        return resolve(result);
      } catch (err) {
        if (err.message.startsWith('RATE_LIMIT') && attempt < maxRetries - 1) {
          const backoff = 5000 + attempt * 3000;  // 5s, 8s, 11s, 14s, 17s
          console.log(`  [rate limit, backing off ${backoff}ms]`);
          await new Promise(r => setTimeout(r, backoff));
          continue;
        }
        return reject(err);
      }
    }
  });
}

function downloadImage(url, dest) {
  return new Promise((resolve, reject) => {
    const proto = url.startsWith('https') ? https : require('http');
    proto.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) return downloadImage(res.headers.location, dest).then(resolve).catch(reject);
      if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
      const f = fs.createWriteStream(dest);
      res.pipe(f);
      f.on('finish', () => f.close(resolve));
      f.on('error', reject);
    }).on('error', reject);
  });
}

function getExt(url) {
  if (url.includes('.jpeg') || url.includes('.jpg')) return '.jpg';
  if (url.includes('.png')) return '.png';
  return '.jpg';
}

async function generateAndSave(prompt, fileBase) {
  const remoteUrl = await callImageAPI(prompt);
  const ext = getExt(remoteUrl);
  const fileName = `${fileBase}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${ext}`;
  const filePath = path.join(UPLOAD_DIR, fileName);
  await downloadImage(remoteUrl, filePath);
  return `/uploads/fortune/${fileName}`;
}

function buildPrompt(code, stage, equip = {}) {
  const stageDesc = STAGE_EVO[stage];
  const baseDesc = FORTUNE_BASE[code];
  let prompt = `${baseDesc}, ${stageDesc}, kawaii style, full body, soft pastel lighting`;
  if (equip.cos) prompt += `, ${COSTUME_DESCS[equip.cos]}`;
  if (equip.acc) prompt += `, ${ACCESSORY_DESCS[equip.acc]}`;
  if (equip.bg) prompt += `, standing in ${BG_DESCS[equip.bg]}`;
  else prompt += `, standing on a soft pastel yellow gradient background`;
  return prompt;
}

function buildExpectedTasks() {
  const tasks = [];
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      tasks.push({ code, stage, assetType: 'character', equip: {} });
      for (const bg of ['palace', 'mountain', 'cave']) {
        tasks.push({ code, stage, assetType: `bg_${bg}`, equip: { bg } });
      }
      tasks.push({ code, stage, assetType: 'cos_dragon_robe', equip: { cos: 'dragon_robe' } });
      tasks.push({ code, stage, assetType: 'cos_jade_armor', equip: { cos: 'jade_armor' } });
      tasks.push({ code, stage, assetType: 'cos_imperial_robe', equip: { cos: 'imperial_robe' } });
      tasks.push({ code, stage, assetType: 'acc_golden_whip', equip: { acc: 'golden_whip' } });
      tasks.push({ code, stage, assetType: 'acc_jade_seal', equip: { acc: 'jade_seal' } });
      tasks.push({ code, stage, assetType: 'acc_abacus', equip: { acc: 'abacus' } });
    }
  }
  return tasks;
}

async function main() {
  console.log('\n========================================');
  console.log('  Retry-only 财神图像生成 (智能跳过已存在)');
  console.log('========================================\n');
  if (!API_KEY) { console.error('No API key'); process.exit(1); }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME, charset: 'utf8mb4_unicode_ci'
  });

  // Build expected task list and filter to only those missing in DB
  const allTasks = buildExpectedTasks();
  console.log(`Expected total: ${allTasks.length}`);

  // Get existing
  const [existing] = await conn.query('SELECT fortune_code, stage, asset_type FROM fortune_assets');
  const existSet = new Set(existing.map(r => `${r.fortune_code}|${r.stage}|${r.asset_type}`));
  console.log(`Already in DB: ${existing.length}`);

  const tasks = allTasks.filter(t => !existSet.has(`${t.code}|${t.stage}|${t.assetType}`));
  console.log(`Missing: ${tasks.length}\n`);

  if (tasks.length === 0) {
    console.log('All done!');
    await conn.end();
    return;
  }

  // 2 parallel workers
  let success = 0, fail = 0;
  const worker = async (workerId) => {
    while (true) {
      const task = tasks.shift();
      if (!task) return;
      const prompt = buildPrompt(task.code, task.stage, task.equip);
      const label = `[W${workerId}] ${task.code} s${task.stage} ${task.assetType}`;
      process.stdout.write(`${label}... `);
      try {
        const url = await generateAndSave(prompt, `retry_${task.code}_s${task.stage}_${task.assetType}`);
        await conn.query(
          `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, prompt_text, is_default)
           VALUES (?, ?, ?, ?, ?, 1)
           ON DUPLICATE KEY UPDATE image_url = VALUES(image_url), prompt_text = VALUES(prompt_text), generated_at = NOW()`,
          [task.code, task.stage, task.assetType, url, prompt]
        );
        console.log('✓');
        success++;
      } catch (err) {
        console.log(`✗ ${err.message.substring(0, 50)}`);
        fail++;
        // Put back at end for one more retry
        tasks.push(task);
      }
      await new Promise(r => setTimeout(r, 1000));  // 1s between calls
    }
  };

  await Promise.all([worker(1), worker(2)]);
  await conn.end();
  console.log(`\nDone. Success: ${success}, Failed: ${fail}\n`);
}

main().catch(err => { console.error('FATAL:', err); process.exit(1); });
