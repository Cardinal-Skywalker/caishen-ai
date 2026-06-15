/**
 * Priority image generator:
 * 1. 25 base character images (5 fortunes x 5 stages) - default background baked in
 * 2. 50 character+background images (5 fortunes x 5 stages x 2 most popular backgrounds)
 *
 * Total: ~75 images. Runtime: ~2 min.
 * Other combinations will be generated lazily on first equip via /api/admin/fortune-assets/generate-combination.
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
  zhaogongming: 'A Chinese god of wealth character named Zhao Gongming',
  bigan: 'A Chinese literati god of wealth named Bi Gan',
  guanyu: 'A Chinese martial god of wealth named Guan Yu',
  chairong: 'A Chinese emperor god of wealth named Chai Rong',
  wanghai: 'A Chinese trade ancestor god named Wang Hai'
};

const STAGE_DETAILS = {
  1: 'in simple novice attire, young apprentice, beginner form, soft celestial golden aura',
  2: 'in elegant traditional robes, dignified look, golden glow',
  3: 'in magnificent traditional Chinese deity robes with full regalia, divine aura, holding traditional treasures',
  4: 'in glorious imperial celestial form with golden light, surrounded by golden treasures, divine majesty',
  5: 'in ultimate celestial form with cosmic light, multiple golden auras, surrounded by infinite treasures, divine supremacy'
};

const BG_DESCS = {
  palace:   'majestic Chinese imperial palace with golden roofs and red pillars, jade floors, mystical floating clouds',
  mountain: 'mystical floating Chinese island with misty mountains, waterfalls, ancient pine trees, golden clouds',
  cave:     'traditional Chinese fortune temple with golden altar, incense smoke, red lanterns, stone lions',
  bamboo:   'tranquil Chinese bamboo forest with stone path, traditional pavilion, misty mountains',
  market:   'bustling ancient Chinese marketplace with red lanterns, traditional shops, warm golden light',
  ocean:    'majestic Chinese dragon palace underwater with coral arches, golden treasures, blue-green water'
};

const FORTUNE_CODES = ['zhaogongming', 'bigan', 'guanyu', 'chairong', 'wanghai'];
const STAGES = [1, 2, 3, 4, 5];
// Priority backgrounds (most popular / lowest price)
const PRIORITY_BGS = [
  { itemId: 21, code: 'palace',   desc: BG_DESCS.palace },     // 紫禁金殿
  { itemId: 22, code: 'mountain', desc: BG_DESCS.mountain }    // 蓬莱仙岛
];

function callImageAPI(prompt) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({ model: 'image-01', prompt, aspect_ratio: '1:1', response_format: 'url' });
    const url = new URL(API_ENDPOINT);
    const req = https.request({
      method: 'POST',
      hostname: url.hostname,
      path: url.pathname,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Length': Buffer.byteLength(data)
      }
    }, (res) => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          if (json.base_resp?.status_code !== 0) return reject(new Error(`API ${json.base_resp?.status_code}: ${json.base_resp?.status_msg}`));
          const imageUrl = json.data?.image_urls?.[0] || json.image_url;
          if (!imageUrl) return reject(new Error('No image URL'));
          resolve(imageUrl);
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
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return downloadImage(res.headers.location, dest).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
      const file = fs.createWriteStream(dest);
      res.pipe(file);
      file.on('finish', () => file.close(resolve));
      file.on('error', reject);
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
  const fileName = `${fileBase}_${Date.now().toString(36)}${ext}`;
  const filePath = path.join(UPLOAD_DIR, fileName);
  await downloadImage(remoteUrl, filePath);
  return `/uploads/fortune/${fileName}`;
}

async function upsertAsset(conn, fortuneCode, stage, assetType, imageUrl, prompt) {
  await conn.query(
    `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, prompt_text, is_default)
     VALUES (?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE image_url = VALUES(image_url), prompt_text = VALUES(prompt_text), generated_at = NOW()`,
    [fortuneCode, stage, assetType, imageUrl, prompt]
  );
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  console.log('\n========================================');
  console.log('  Priority 财神 + 背景 图生成 (75 张)');
  console.log('========================================\n');

  if (!API_KEY) {
    console.error('ERROR: API key not set');
    process.exit(1);
  }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME, charset: 'utf8mb4_unicode_ci'
  });

  const tasks = [];

  // 1. Base character images (with default background)
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      const prompt = `${FORTUNE_BASE[code]} ${STAGE_DETAILS[stage]}, standing on a soft celestial golden gradient background, full body shot, highly detailed, traditional Chinese mythology art`;
      tasks.push({
        code, stage,
        assetType: 'character',
        prompt,
        fileBase: `combo_${code}_s${stage}_character`
      });
    }
  }

  // 2. Character + 2 priority backgrounds
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      for (const bg of PRIORITY_BGS) {
        const prompt = `${FORTUNE_BASE[code]} ${STAGE_DETAILS[stage]}, standing in ${bg.desc}, full body shot, highly detailed, traditional Chinese mythology art, scenic environment, traditional background`;
        tasks.push({
          code, stage,
          assetType: `bg_${bg.code}`,
          prompt,
          fileBase: `combo_${code}_s${stage}_bg_${bg.code}`
        });
      }
    }
  }

  console.log(`Total tasks: ${tasks.length} (25 base + 50 bg)\n`);
  let success = 0, fail = 0;

  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    const label = `[${i+1}/${tasks.length}] ${t.code} s${t.stage} ${t.assetType}`;
    process.stdout.write(`${label}... `);
    try {
      const localPath = await generateAndSave(t.prompt, t.fileBase);
      await upsertAsset(conn, t.code, t.stage, t.assetType, localPath, t.prompt);
      console.log(`✓`);
      success++;
    } catch (err) {
      console.log(`✗ ${err.message.substring(0, 60)}`);
      fail++;
    }
    await sleep(600);
  }

  await conn.end();

  console.log('\n========================================');
  console.log(`Done. Success: ${success}, Failed: ${fail}`);
  console.log('========================================\n');
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
