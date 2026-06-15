/**
 * Cute cartoon style combination generator.
 *
 * Design: 5 fortunes × 5 stages × N common combos
 *   - 1 base character (default background)        = 25 images
 *   - 3 background-only combos (no costume/acc)   = 75 images
 *   - 3 costume-only combos                       = 75 images
 *   - 3 accessory-only combos                     = 75 images
 *   - 3 bg+costume combos (each bg + top cos)     = 75 images
 *                                                     =====
 *                                                  325 images
 *
 * All images: **kawaii/cute cartoon style** (no realistic)
 * Other combinations (cos+acc, full combo) generated lazily on first equip.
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

// ============================================================
// 5 fortunes with cute cartoon base descriptions
// ============================================================
const FORTUNE_BASE_CUTE = {
  zhaogongming: {
    1: 'A cute chibi cartoon Chinese God of Wealth apprentice, a chubby little boy with rosy cheeks, wearing a small golden yellow robe, holding a tiny golden ingot, big sparkly eyes, kawaii style, full body, simple pose',
    2: 'A cute chibi cartoon Chinese God of Wealth deity, a young boy with rosy cheeks, wearing an elegant golden robe with a small black hat, holding a tiny golden whip, kawaii style, big head small body proportions, full body',
    3: 'A cute chibi cartoon Chinese God of Wealth Zhao Gongming, a dignified chibi boy with small black beard, wearing a luxurious gold and red dragon-embroidered robe, holding a small golden iron whip, cute round face, kawaii style, full body',
    4: 'A cute chibi cartoon supreme God of Wealth, a chibi deity in magnificent golden imperial dragon robe with a tiny jade crown, holding a small ruyi scepter, surrounded by tiny floating golden ingots, kawaii style, full body',
    5: 'A cute chibi cartoon primordial supreme God of Wealth, a chibi deity in glowing golden ceremonial armor, holding tiny treasures, surrounded by sparkles and small golden ingots, cosmic glow but cute kawaii style, full body'
  },
  bigan: {
    1: 'A cute chibi cartoon Chinese scholar apprentice, a chubby little boy in simple blue Han robe, holding a small bamboo scroll, round glasses, kawaii style, full body',
    2: 'A cute chibi cartoon Chinese scholar Bi Gan, a chibi young man in green official robe with a tiny jade pendant, holding a small scroll of wisdom, kind smile, kawaii style, full body',
    3: 'A cute chibi cartoon Chinese literati god of wealth Bi Gan, a chibi wise man in green and gold scholar robe with crane embroidery, holding a small jade ruyi scepter, kind smile, kawaii style, full body',
    4: 'A cute chibi cartoon wise Bi Gan, a chibi sage in magnificent green and gold ceremonial robe with phoenix motifs, holding a tiny golden scale of justice, kind gentle expression, kawaii style, full body',
    5: 'A cute chibi cartoon celestial scholar Bi Gan, a chibi radiant sage in flowing green and gold robes, holding a small book and tiny treasure, surrounded by floating books and sparkles, kawaii style, full body'
  },
  guanyu: {
    1: 'A cute chibi cartoon Chinese warrior apprentice, a chubby little boy in red training robe, holding a tiny spear, serious cute face, kawaii style, full body',
    2: 'A cute chibi cartoon Chinese warrior deity Guan Yu, a chibi strong young man with iconic long red beard, wearing green war robe with small golden armor pieces, holding a tiny guandao halberd, kawaii style, full body',
    3: 'A cute chibi cartoon martial god of wealth Guan Yu, a chibi mighty warrior with long flowing red beard, wearing green and gold armor with red cape, holding a small Green Dragon Crescent Blade, kawaii style, full body',
    4: 'A cute chibi cartoon divine Guan Yu, a chibi legendary warrior on a tiny red warhorse, holding a small Green Dragon Blade raised, surrounded by tiny loyal generals, kawaii style, full body',
    5: 'A cute chibi cartoon celestial Guan Yu, a chibi glowing warrior in magnificent golden armor with red cape flowing, holding a small Green Dragon Blade upward, sparkles, kawaii style, full body'
  },
  chairong: {
    1: 'A cute chibi cartoon Chinese prince apprentice, a chubby little boy in yellow training robe, holding a tiny royal seal, kawaii style, full body',
    2: 'A cute chibi cartoon Chinese emperor Chai Rong, a chibi handsome young ruler in yellow royal robe with small dragon embroidery, holding a tiny imperial jade seal, kawaii style, full body',
    3: 'A cute chibi cartoon imperial emperor Chai Rong, a chibi ruler in magnificent yellow and gold dragon robe, wearing tiny emperor crown with jade beads, holding a small imperial jade seal, kawaii style, full body',
    4: 'A cute chibi cartoon divine Emperor Chai Rong, a chibi glorious sovereign in radiant gold and crimson imperial dragon robe, surrounded by tiny golden dragons and phoenixes, holding a small imperial seal, kawaii style, full body',
    5: 'A cute chibi cartoon heavenly sovereign Chai Rong, a chibi celestial emperor in flowing gold imperial robes, holding a small imperial jade seal, surrounded by nine tiny golden dragons, kawaii style, full body'
  },
  wanghai: {
    1: 'A cute chibi cartoon Chinese merchant apprentice, a chubby little boy in brown hemp robe, holding a tiny abacus, kawaii style, full body',
    2: 'A cute chibi cartoon Chinese merchant ancestor Wang Hai, a chibi clever trader in brown traveling robe with small jade ornaments, holding a tiny bronze abacus, kawaii style, full body',
    3: 'A cute chibi cartoon trade ancestor god Wang Hai, a chibi wise merchant in elegant blue and gold traveling robe with cattle motifs, holding a small bronze abacus, kawaii style, full body',
    4: 'A cute chibi cartoon divine trade ancestor Wang Hai, a chibi prosperous merchant in magnificent blue and gold ceremonial robe, holding small overflowing treasure baskets, kawaii style, full body',
    5: 'A cute chibi cartoon celestial trade god Wang Hai, a chibi radiant merchant in flowing blue and gold robes, holding small treasure and abacus, surrounded by tiny golden ingots, kawaii style, full body'
  }
};

// ============================================================
// Equipment descriptions (cute cartoon style)
// ============================================================
const BG_DESCS = {
  palace:   'a cute cartoon majestic Chinese imperial palace with golden roofs, red pillars, jade floors, and floating sparkly clouds, panoramic background',
  mountain: 'a cute cartoon mystical floating Chinese island with misty mountains, tiny waterfalls, small pine trees, and golden clouds, panoramic background',
  cave:     'a cute cartoon traditional Chinese fortune temple with a small golden altar, tiny incense smoke, red lanterns, panoramic background',
  market:   'a cute cartoon bustling ancient Chinese marketplace with tiny red lanterns, small traditional shops, warm golden light, panoramic background',
  bamboo:   'a cute cartoon tranquil Chinese bamboo forest with stone path, small pavilion, misty mountains, panoramic background',
  ocean:    'a cute cartoon Chinese dragon palace underwater with tiny coral arches, golden treasures, blue-green water, panoramic background'
};

const COSTUME_DESCS = {
  dragon_robe:    'wearing a cute cartoon ornate Chinese imperial dragon robe with golden dragons embroidered on red silk, kawaii style',
  phoenix_robe:   'wearing a cute cartoon elegant Chinese phoenix robe with colorful phoenix embroidery on gold silk, kawaii style',
  jade_armor:     'wearing a cute cartoon ancient Chinese jade warrior armor with gold accents and tiny red cape, kawaii style',
  scholar_robe:   'wearing a cute cartoon refined Chinese scholar robe in dark blue with crane embroidery, kawaii style',
  merchant_robe:  'wearing a cute cartoon prosperous Chinese merchant ceremonial robe in brown and gold with tiny coin motifs, kawaii style',
  celestial_robe: 'wearing a cute cartoon divine Chinese sage robe in white and gold with tiny cloud patterns, kawaii style'
};

const ACCESSORY_DESCS = {
  golden_whip:    'and holding a cute cartoon small Chinese deity golden ceremonial whip',
  jade_ruyi:      'and holding a cute cartoon small Chinese jade ruyi scepter',
  guandao:        'and holding a cute cartoon small legendary Chinese Green Dragon Crescent Blade guandao',
  jade_seal:      'and holding a cute cartoon small Chinese imperial jade seal with tiny dragon patterns',
  abacus:         'and holding a cute cartoon small Chinese bronze abacus with golden beads',
  treasure_bowl:  'and holding a cute cartoon small Chinese treasure bowl overflowing with tiny golden ingots',
  gold_gourd:     'and holding a cute cartoon small Chinese golden gourd talisman',
  heaven_sword:   'and holding a cute cartoon small Chinese celestial emperor sword',
  chaos_pearl:    'and holding a cute cartoon small Chinese primordial chaos pearl glowing softly'
};

const FORTUNE_CODES = ['zhaogongming', 'bigan', 'guanyu', 'chairong', 'wanghai'];
const STAGES = [1, 2, 3, 4, 5];

// Pick top 3 of each (cheapest/most accessible for users)
const PRIORITY_BGS = ['palace', 'mountain', 'cave'];  // 紫禁金殿, 蓬莱仙岛, 财神庙
const PRIORITY_COSTUMES = ['dragon_robe', 'jade_armor', 'phoenix_robe'];  // 黄金官服, 武圣战袍, 凤羽霓裳
const PRIORITY_ACCESSORIES = ['golden_whip', 'guandao', 'jade_seal'];  // 金鞭, 青龙偃月刀, 玉玺

// ============================================================
// API helpers
// ============================================================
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

// ============================================================
// Build prompts
// ============================================================
function buildBasePrompt(fortuneCode, stage) {
  return FORTUNE_BASE_CUTE[fortuneCode][stage] + ', standing on a soft pastel yellow gradient background, kawaii style, full body shot';
}

function buildBgPrompt(fortuneCode, stage, bgCode) {
  return FORTUNE_BASE_CUTE[fortuneCode][stage] + ', standing in ' + BG_DESCS[bgCode] + ', kawaii style, full body shot, scenic environment';
}

function buildCostumePrompt(fortuneCode, stage, costumeCode) {
  return FORTUNE_BASE_CUTE[fortuneCode][stage] + ', ' + COSTUME_DESCS[costumeCode] + ', standing on a soft pastel yellow gradient background, kawaii style, full body shot';
}

function buildAccessoryPrompt(fortuneCode, stage, accCode) {
  return FORTUNE_BASE_CUTE[fortuneCode][stage] + ', ' + ACCESSORY_DESCS[accCode] + ', standing on a soft pastel yellow gradient background, kawaii style, full body shot';
}

function buildBgCostumePrompt(fortuneCode, stage, bgCode, costumeCode) {
  return FORTUNE_BASE_CUTE[fortuneCode][stage] + ', ' + COSTUME_DESCS[costumeCode] + ', standing in ' + BG_DESCS[bgCode] + ', kawaii style, full body shot, scenic environment';
}

// ============================================================
// Main
// ============================================================
async function main() {
  console.log('\n========================================');
  console.log('  可爱卡通风格 财神组合图像生成 (325 张)');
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

  // 1. Base character images (25)
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      tasks.push({
        code, stage,
        assetType: 'character',
        prompt: buildBasePrompt(code, stage),
        fileBase: `cute_${code}_s${stage}_character`
      });
    }
  }

  // 2. Background-only (75)
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      for (const bg of PRIORITY_BGS) {
        tasks.push({
          code, stage,
          assetType: `bg_${bg}`,
          prompt: buildBgPrompt(code, stage, bg),
          fileBase: `cute_${code}_s${stage}_bg_${bg}`
        });
      }
    }
  }

  // 3. Costume-only (75)
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      for (const cos of PRIORITY_COSTUMES) {
        tasks.push({
          code, stage,
          assetType: `cos_${cos}`,
          prompt: buildCostumePrompt(code, stage, cos),
          fileBase: `cute_${code}_s${stage}_cos_${cos}`
        });
      }
    }
  }

  // 4. Accessory-only (75)
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      for (const acc of PRIORITY_ACCESSORIES) {
        tasks.push({
          code, stage,
          assetType: `acc_${acc}`,
          prompt: buildAccessoryPrompt(code, stage, acc),
          fileBase: `cute_${code}_s${stage}_acc_${acc}`
        });
      }
    }
  }

  // 5. BG + Costume combos (75) -- bg_xxx_cos_yyy
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      for (const bg of PRIORITY_BGS) {
        // Pick the "best" costume per stage (most thematically appropriate)
        const stageCostume = { 1: 'dragon_robe', 2: 'phoenix_robe', 3: 'jade_armor', 4: 'celestial_robe', 5: 'celestial_robe' }[stage];
        tasks.push({
          code, stage,
          assetType: `bg_${bg}_cos_${stageCostume}`,
          prompt: buildBgCostumePrompt(code, stage, bg, stageCostume),
          fileBase: `cute_${code}_s${stage}_bg_${bg}_cos_${stageCostume}`
        });
      }
    }
  }

  console.log(`Total tasks: ${tasks.length} (25 base + 75 bg + 75 cos + 75 acc + 75 bg+cos)\n`);

  // Clear existing combo images
  await conn.query("DELETE FROM fortune_assets");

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
