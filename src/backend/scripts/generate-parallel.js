/**
 * Parallel image generator (5 fortune workers, 5 stages each, all equipment).
 * Each worker handles 1 fortune (5 stages × N equipment combos).
 * 5 workers in parallel = ~5x faster than serial.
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
  dragon_robe:    'wearing a cute cartoon imperial Chinese dragon robe with golden dragons on red silk',
  jade_armor:     'wearing a cute cartoon ancient Chinese jade warrior armor with gold accents and tiny red cape',
  imperial_robe:  'wearing a cute cartoon imperial Chinese emperor dragon robe with nine golden dragons on yellow silk'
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

function callImageAPI(prompt) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({ model: 'image-01', prompt, aspect_ratio: '1:1', response_format: 'url' });
    const url = new URL(API_ENDPOINT);
    const req = https.request({
      method: 'POST',
      hostname: url.hostname, path: url.pathname,
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${API_KEY}`, 'Content-Length': Buffer.byteLength(data) }
    }, (res) => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          if (json.base_resp?.status_code !== 0) return reject(new Error(`API ${json.base_resp?.status_code}: ${json.base_resp?.status_msg}`));
          const u = json.data?.image_urls?.[0] || json.image_url;
          if (!u) return reject(new Error('No URL'));
          resolve(u);
        } catch (e) { reject(e); }
      });
    });
    req.on('error', reject);
    req.write(data);
    req.end();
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

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function processFortune(conn, code) {
  const tasks = [];
  // 1. Base character
  for (const stage of STAGES) {
    tasks.push({ stage, assetType: 'character', equip: {} });
  }
  // 2. 3 backgrounds
  for (const stage of STAGES) {
    for (const bg of ['palace', 'mountain', 'cave']) {
      tasks.push({ stage, assetType: `bg_${bg}`, equip: { bg } });
    }
  }
  // 3. 3 costumes
  for (const stage of STAGES) {
    tasks.push({ stage, assetType: 'cos_dragon_robe', equip: { cos: 'dragon_robe' } });
    tasks.push({ stage, assetType: 'cos_jade_armor', equip: { cos: 'jade_armor' } });
    tasks.push({ stage, assetType: 'cos_imperial_robe', equip: { cos: 'imperial_robe' } });
  }
  // 4. 3 accessories
  for (const stage of STAGES) {
    tasks.push({ stage, assetType: 'acc_golden_whip', equip: { acc: 'golden_whip' } });
    tasks.push({ stage, assetType: 'acc_jade_seal', equip: { acc: 'jade_seal' } });
    tasks.push({ stage, assetType: 'acc_abacus', equip: { acc: 'abacus' } });
  }

  let success = 0, fail = 0;
  for (const t of tasks) {
    const prompt = buildPrompt(code, t.stage, t.equip);
    const label = `${code} s${t.stage} ${t.assetType}`;
    process.stdout.write(`[${code}] ${label}... `);
    try {
      const url = await generateAndSave(prompt, `par_${code}_s${t.stage}_${t.assetType}`);
      await conn.query(
        `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, prompt_text, is_default)
         VALUES (?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE image_url = VALUES(image_url), prompt_text = VALUES(prompt_text), generated_at = NOW()`,
        [code, t.stage, t.assetType, url, prompt]
      );
      console.log('✓');
      success++;
    } catch (err) {
      console.log(`✗ ${err.message.substring(0, 50)}`);
      fail++;
    }
    await sleep(400);  // Faster rate
  }
  return { success, fail };
}

async function main() {
  console.log('\n========================================');
  console.log('  Parallel 财神图像生成 (5 财神并行)');
  console.log('========================================\n');
  if (!API_KEY) { console.error('No API key'); process.exit(1); }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME, charset: 'utf8mb4_unicode_ci'
  });

  await conn.query('DELETE FROM fortune_assets');

  // Run all 5 fortunes in parallel
  const results = await Promise.all(FORTUNE_CODES.map(code => processFortune(conn, code)));
  await conn.end();

  const total = results.reduce((s, r) => s + r.success + r.fail, 0);
  const success = results.reduce((s, r) => s + r.success, 0);
  const fail = results.reduce((s, r) => s + r.fail, 0);
  console.log(`\nDone. Total: ${total}, Success: ${success}, Failed: ${fail}\n`);
}

main().catch(err => { console.error('FATAL:', err); process.exit(1); });
