/**
 * Minimum viable image set:
 * - 25 base character images
 * - 25 + 3 background-only combos (75)
 * - 25 + 3 costume-only combos (75)
 * - 25 + 3 accessory-only combos (75)
 * = 250 images, ~5-7 min runtime
 *
 * All combos (bg+cos, cos+acc, full) are lazy-generated on first equip.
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

// Cute cartoon-style base prompts (shorter for faster gen)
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
  dragon_robe: 'wearing a cute cartoon imperial Chinese dragon robe with golden dragons',
  jade_armor:  'wearing a cute cartoon ancient Chinese jade warrior armor with gold accents and tiny red cape',
  dragon_robe2: 'wearing a cute cartoon imperial Chinese emperor dragon robe with nine golden dragons on yellow silk'  // 帝王龙袍
};
const ACCESSORY_DESCS = {
  golden_whip: 'and holding a cute cartoon small Chinese golden ceremonial whip',
  jade_seal:   'and holding a cute cartoon small Chinese imperial jade seal',
  abacus:      'and holding a cute cartoon small Chinese bronze abacus with golden beads'
};

// Stage evolution (just scaling: 1=child, 3=adult, 5=god)
const STAGE_EVO = {
  1: 'as a cute young chibi apprentice child',
  2: 'as a cute chibi young deity',
  3: 'as a cute chibi adult deity in full regalia',
  4: 'as a cute chibi majestic divine being with golden aura',
  5: 'as a cute chibi ultimate celestial god with cosmic glow'
};

const FORTUNE_CODES = ['zhaogongming', 'bigan', 'guanyu', 'chairong', 'wanghai'];
const STAGES = [1, 2, 3, 4, 5];

// Map shop item id -> the descriptive key
// Note: we have 2 items mapping to dragon_robe concept (黄金官服 + 帝王龙袍)
// We use one "dragon_robe" key for generation, but both items will reference it
const ITEM_TO_KEY = {
  // backgrounds
  21: { type: 'bg', key: 'palace' },
  22: { type: 'bg', key: 'mountain' },
  23: { type: 'bg', key: 'cave' },
  // costumes
  28: { type: 'cos', key: 'dragon_robe' },  // 黄金官服
  30: { type: 'cos', key: 'jade_armor' },   // 武圣战袍
  31: { type: 'cos', key: 'dragon_robe' },  // 帝王龙袍 (use same key as 黄金官服 - both imperial dragon robe)
  // accessories
  37: { type: 'acc', key: 'golden_whip' },
  39: { type: 'acc', key: 'jade_seal' },
  40: { type: 'acc', key: 'abacus' }
};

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
  const fileName = `${fileBase}_${Date.now().toString(36)}${ext}`;
  const filePath = path.join(UPLOAD_DIR, fileName);
  await downloadImage(remoteUrl, filePath);
  return `/uploads/fortune/${fileName}`;
}

async function upsertAsset(conn, code, stage, assetType, url, prompt) {
  await conn.query(
    `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, prompt_text, is_default)
     VALUES (?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE image_url = VALUES(image_url), prompt_text = VALUES(prompt_text), generated_at = NOW()`,
    [code, stage, assetType, url, prompt]
  );
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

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

async function main() {
  console.log('\n========================================');
  console.log('  Minimum viable 财神图像集 (250 张)');
  console.log('========================================\n');
  if (!API_KEY) { console.error('No API key'); process.exit(1); }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME, charset: 'utf8mb4_unicode_ci'
  });

  // Clear all
  await conn.query('DELETE FROM fortune_assets');

  const tasks = [];

  // 1. Base character (25)
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      tasks.push({ code, stage, assetType: 'character', equip: {}, prompt: buildPrompt(code, stage) });
    }
  }

  // 2. 3 backgrounds only (75)
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      for (const bg of ['palace', 'mountain', 'cave']) {
        tasks.push({ code, stage, assetType: `bg_${bg}`, equip: { bg }, prompt: buildPrompt(code, stage, { bg }) });
      }
    }
  }

  // 3. 3 costumes only (75)
  // Note: dragon_robe key maps to BOTH items 28 and 31, so the asset_type is `cos_dragon_robe`
  // We use single key for storage since the visual is similar (both imperial dragon robe)
  // But to make them distinct we use cos_dragon_robe for both (overwrites might happen)
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      tasks.push({ code, stage, assetType: 'cos_dragon_robe', equip: { cos: 'dragon_robe' }, prompt: buildPrompt(code, stage, { cos: 'dragon_robe' }) });
      tasks.push({ code, stage, assetType: 'cos_jade_armor', equip: { cos: 'jade_armor' }, prompt: buildPrompt(code, stage, { cos: 'jade_armor' }) });
      // 帝王龙袍 uses same dragon_robe but stored separately under different asset_type
      tasks.push({ code, stage, assetType: 'cos_imperial_robe', equip: { cos: 'dragon_robe2' }, prompt: buildPrompt(code, stage, { cos: 'dragon_robe2' }) });
    }
  }

  // 4. 3 accessories only (75)
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      tasks.push({ code, stage, assetType: 'acc_golden_whip', equip: { acc: 'golden_whip' }, prompt: buildPrompt(code, stage, { acc: 'golden_whip' }) });
      tasks.push({ code, stage, assetType: 'acc_jade_seal', equip: { acc: 'jade_seal' }, prompt: buildPrompt(code, stage, { acc: 'jade_seal' }) });
      tasks.push({ code, stage, assetType: 'acc_abacus', equip: { acc: 'abacus' }, prompt: buildPrompt(code, stage, { acc: 'abacus' }) });
    }
  }

  console.log(`Total tasks: ${tasks.length}\n`);
  let success = 0, fail = 0;
  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    const label = `[${i+1}/${tasks.length}] ${t.code} s${t.stage} ${t.assetType}`;
    process.stdout.write(`${label}... `);
    try {
      const url = await generateAndSave(t.prompt, `min_${t.code}_s${t.stage}_${t.assetType}`);
      await upsertAsset(conn, t.code, t.stage, t.assetType, url, t.prompt);
      console.log('✓');
      success++;
    } catch (err) {
      console.log(`✗ ${err.message.substring(0, 60)}`);
      fail++;
    }
    await sleep(700);
  }
  await conn.end();
  console.log(`\nDone. Success: ${success}, Failed: ${fail}\n`);
}

main().catch(err => { console.error('FATAL:', err); process.exit(1); });
