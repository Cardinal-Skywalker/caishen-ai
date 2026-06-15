/**
 * Generate combined fortune images:
 * - 25 base character images (with default bg) -- REPLACES the 25 already in DB
 * - 175 character+background images (5 fortunes x 7 bgs x 5 stages)
 * - 25 character+costume images (5 fortunes x 5 stages, top costume)
 * - 25 character+accessory images (5 fortunes x 5 stages, top accessory)
 *
 * Each (fortune, stage, equipment) combination becomes a separate
 * fortune_assets row keyed by asset_type.
 *
 * Total: ~250 images. Expected runtime: 10-15 min at 800ms/image.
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

// Per-fortune base prompts (from imageService.js)
const FORTUNE_BASE = {
  zhaogongming: {
    1: 'A young Chinese deity apprentice in golden Han dynasty robe, holding a small golden ingot, simple round face, traditional Chinese style, cartoon style, full body',
    2: 'Chinese fortune deity Zhao Gongming in elegant golden robe with long black beard, holding a golden whip, heroic pose, full body',
    3: 'The great Chinese god of wealth Zhao Gongming, dignified middle-aged man with long flowing black beard, wearing luxurious gold and red dragon-embroidered robe, holding a golden iron whip, golden aura, traditional Chinese mythology painting style, full body',
    4: 'Legendary Zhao Gongming the supreme god of wealth, majestic form in golden imperial dragon robe with jade crown, holding a golden ruyi scepter and iron whip, surrounded by golden treasures, divine golden light aura, traditional Chinese mythology art, full body',
    5: 'The primordial god of wealth Zhao Gongming, celestial form glowing with cosmic golden light, wearing ornate golden ceremonial armor with multiple treasures visible, surrounded by infinite gold ingots and jade, ultra divine Chinese mythology art, full body'
  },
  bigan: {
    1: 'A young Chinese scholar in simple blue Han dynasty robe, holding a bamboo scroll, modest kind face, traditional Chinese style, cartoon style, full body',
    2: 'Chinese scholar Bi Gan, dignified man with kind expression, wearing green official robe with jade pendant, holding a scroll of wisdom, gentle aura, full body',
    3: 'The literati god of wealth Bi Gan, wise middle-aged man with calm serene face, wearing green and gold scholar robe with crane embroidery, holding a jade ruyi scepter, jade green aura, traditional Chinese mythology painting, full body',
    4: 'Ancient wise Bi Gan the impartial god of commerce, wearing magnificent green and gold ceremonial robe with phoenix motifs, holding a golden scale of justice, jade green aura, traditional Chinese mythology art, full body',
    5: 'The omniscient celestial scholar Bi Gan, radiant form with flowing green and gold robes glowing with jade light, holding ancient scrolls, surrounded by floating books and treasures, ultra divine Chinese mythology art, full body'
  },
  guanyu: {
    1: 'A young Chinese warrior in red training robe, holding a simple spear, disciplined serious face, traditional Chinese style, cartoon style, full body',
    2: 'Chinese warrior deity Guan Yu, strong man with iconic long red beard, wearing green war robe with golden armor pieces, holding a guandao halberd, martial aura, full body',
    3: 'The great warrior god of wealth Guan Yu, mighty figure with iconic long flowing red beard, wearing full green and gold armor with red cape, wielding the legendary Green Dragon Crescent Blade, golden red aura, traditional Chinese mythology painting, full body',
    4: 'The divine Guan Yu in full legendary armor, riding a red warhorse, holding the Green Dragon Crescent Blade raised, surrounded by loyal generals, golden imperial aura with red glow, traditional Chinese mythology art, full body',
    5: 'The celestial form of Guan Yu the martial god, glowing with righteous golden-red divine light, in magnificent golden armor with red cape flowing, holding the Green Dragon Blade pointed upward, ultra divine Chinese mythology art, full body'
  },
  chairong: {
    1: 'A young Chinese prince in simple yellow training robe, holding a small royal seal, regal calm face, traditional Chinese style, cartoon style, full body',
    2: 'Chinese emperor Chai Rong, handsome young ruler wearing yellow royal robe with dragon embroidery, holding imperial jade seal, golden aura, full body',
    3: 'The imperial Chai Rong emperor of Later Zhou, dignified ruler in magnificent yellow and gold dragon robe, wearing emperor crown with jade beads, holding imperial jade seal and ruyi scepter, golden imperial aura, traditional Chinese mythology painting, full body',
    4: 'The divine Emperor Chai Rong, glorious sovereign in radiant gold and crimson imperial dragon robe, surrounded by golden dragons and phoenixes, holding the divine imperial seal that radiates golden light, traditional Chinese mythology art, full body',
    5: 'The heavenly sovereign Chai Rong, celestial emperor form in flowing gold imperial robes glowing with divine yellow light, holding the imperial jade seal radiating power, surrounded by nine golden dragons, ultra divine Chinese mythology art, full body'
  },
  wanghai: {
    1: 'A young Chinese merchant in simple brown hemp robe, holding a small abacus, energetic clever face, traditional Chinese style, cartoon style, full body',
    2: 'Chinese merchant ancestor Wang Hai, clever trader wearing brown traveling robe with jade ornaments, holding a large bronze abacus, lively aura, full body',
    3: 'The trade ancestor god Wang Hai, wise merchant wearing elegant blue and gold traveling merchant robe with cattle motifs, holding a divine bronze abacus that radiates wealth energy, blue water aura, traditional Chinese mythology painting, full body',
    4: 'The divine trade ancestor Wang Hai, prosperous merchant in magnificent blue and gold ceremonial robe, holding overflowing treasure baskets and scrolls of trade routes, blue-green aura, traditional Chinese mythology art, full body',
    5: 'The celestial trade god Wang Hai, radiant form in flowing blue and gold merchant robes glowing with prosperity light, holding treasure and abacus, surrounded by flowing trade goods and golden ingots, ultra divine Chinese mythology art, full body'
  }
};

const BG_THEMES = {
  21: { code: 'palace',   desc: 'majestic Chinese imperial palace with golden roofs and red pillars, jade floors, mystical floating clouds' },
  22: { code: 'mountain', desc: 'mystical floating Chinese island with misty mountains, waterfalls, ancient pine trees, golden clouds' },
  23: { code: 'cave',     desc: 'traditional Chinese fortune temple with golden altar, incense smoke, red lanterns, stone lions' },
  24: { code: 'palace',   desc: 'celestial Chinese heavenly palace with floating jade pavilions, golden clouds, mystical aura' },
  25: { code: 'cave',     desc: 'crystalline Chinese crystal palace with glowing gems, jade pillars, golden light streams' },
  26: { code: 'palace',   desc: 'highest celestial Chinese heavenly palace with golden towers piercing through nine layers of clouds' },
  27: { code: 'mountain', desc: 'primordial golden Chinese shrine at the dawn of creation, surrounded by cosmic clouds' }
};

const COSTUMES = {
  28: { code: 'dragon_robe',    desc: 'wearing an ornate Chinese imperial dragon robe with golden dragons embroidered on red silk' },
  29: { code: 'scholar_robe',   desc: 'wearing a refined Chinese scholar robe in dark blue with crane embroidery' },
  30: { code: 'jade_armor',     desc: 'wearing an ancient Chinese jade warrior armor with gold accents and red cape' },
  31: { code: 'dragon_robe',    desc: 'wearing an imperial Chinese emperor dragon robe with nine golden dragons on yellow silk' },
  32: { code: 'merchant_robe',  desc: 'wearing a prosperous Chinese merchant ceremonial robe in brown and gold with coin motifs' },
  33: { code: 'phoenix_robe',   desc: 'wearing an elegant Chinese phoenix robe with colorful phoenix embroidery on gold silk' },
  34: { code: 'jade_armor',     desc: 'wearing a divine Chinese celestial warrior armor with jade inlays and gold trim' },
  35: { code: 'celestial_robe', desc: 'wearing a divine Chinese sage robe in purple and gold with cloud patterns' },
  36: { code: 'celestial_robe', desc: 'wearing a primordial Chinese celestial sage robe with cosmic patterns in white and gold' }
};

const ACCESSORIES = {
  37: { code: 'golden_whip',    desc: 'and holding a Chinese deity golden ceremonial whip with intricate dragon engravings' },
  38: { code: 'jade_ruyi',      desc: 'and holding a Chinese jade ruyi scepter carved from pure white jade with green veins' },
  39: { code: 'guandao',        desc: 'and wielding a legendary Chinese Green Dragon Crescent Blade guandao' },
  40: { code: 'jade_seal',      desc: 'and holding a Chinese imperial jade seal carved with dragon patterns and golden square base' },
  41: { code: 'abacus',         desc: 'and holding a Chinese bronze abacus with golden beads' },
  42: { code: 'treasure_bowl',  desc: 'and holding a Chinese treasure bowl overflowing with golden ingots and gems' },
  43: { code: 'gold_gourd',     desc: 'and holding a Chinese golden gourd talisman with mystical cloud engravings' },
  44: { code: 'heaven_sword',   desc: 'and wielding a Chinese celestial emperor sword with golden hilt and jade pommel' },
  45: { code: 'chaos_pearl',    desc: 'and holding a Chinese primordial chaos pearl glowing with cosmic light' }
};

const FORTUNE_CODES = ['zhaogongming', 'bigan', 'guanyu', 'chairong', 'wanghai'];
const STAGES = [1, 2, 3, 4, 5];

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
  return FORTUNE_BASE[fortuneCode][stage] + ', standing on a soft celestial golden gradient background, full body shot, highly detailed, traditional Chinese mythology art';
}

function buildBgPrompt(fortuneCode, stage, bgItemId) {
  const bg = BG_THEMES[bgItemId];
  return FORTUNE_BASE[fortuneCode][stage] + ', standing in ' + bg.desc + ', full body shot, highly detailed, traditional Chinese mythology art, scenic environment, traditional background';
}

function buildCostumePrompt(fortuneCode, stage, costumeItemId) {
  const cos = COSTUMES[costumeItemId];
  return FORTUNE_BASE[fortuneCode][stage] + ', ' + cos.desc + ', standing on a soft celestial golden gradient background, full body shot, highly detailed, traditional Chinese mythology art';
}

function buildAccessoryPrompt(fortuneCode, stage, accItemId) {
  const acc = ACCESSORIES[accItemId];
  return FORTUNE_BASE[fortuneCode][stage] + ', ' + acc.desc + ', standing on a soft celestial golden gradient background, full body shot, highly detailed, traditional Chinese mythology art';
}

// ============================================================
// Main
// ============================================================
async function main() {
  console.log('\n========================================');
  console.log('  财神 + 背景/服装/配饰 组合图像生成');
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

  let total = 0, success = 0, fail = 0;
  const tasks = [];

  // ----- 1. Base character images (with default bg) -----
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      tasks.push({
        type: 'character',
        code, stage,
        assetType: 'character',
        prompt: buildBasePrompt(code, stage),
        fileBase: `combo_${code}_s${stage}_character`
      });
    }
  }

  // ----- 2. Background images (5x7x5=175) -----
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      for (const [bgId, bgInfo] of Object.entries(BG_THEMES)) {
        tasks.push({
          type: 'bg',
          code, stage,
          bgId: parseInt(bgId),
          assetType: `bg_${bgInfo.code}`,
          prompt: buildBgPrompt(code, stage, parseInt(bgId)),
          fileBase: `combo_${code}_s${stage}_bg_${bgInfo.code}`
        });
      }
    }
  }

  // ----- 3. Costume images (5x5=25, top costume per stage) -----
  // Map: stage -> costume id (use the first matching)
  const STAGE_COSTUMES = { 1: 28, 2: 33, 3: 34, 4: 35, 5: 36 };
  const STAGE_ACCESSORIES = { 1: 39, 2: 42, 3: 43, 4: 44, 5: 45 };
  for (const code of FORTUNE_CODES) {
    for (const stage of STAGES) {
      const cosId = STAGE_COSTUMES[stage];
      const accId = STAGE_ACCESSORIES[stage];
      const cos = COSTUMES[cosId];
      const acc = ACCESSORIES[accId];
      tasks.push({
        type: 'costume',
        code, stage,
        costumeId: cosId,
        assetType: `cos_${cos.code}`,
        prompt: buildCostumePrompt(code, stage, cosId),
        fileBase: `combo_${code}_s${stage}_cos_${cos.code}`
      });
      tasks.push({
        type: 'accessory',
        code, stage,
        accId,
        assetType: `acc_${acc.code}`,
        prompt: buildAccessoryPrompt(code, stage, accId),
        fileBase: `combo_${code}_s${stage}_acc_${acc.code}`
      });
    }
  }

  total = tasks.length;
  console.log(`Total tasks: ${total} (25 base + 175 bg + 25 costume + 25 accessory)\n`);

  // Execute sequentially with rate limiting
  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    const label = `[${i+1}/${total}] ${t.code} s${t.stage} ${t.type}`;
    process.stdout.write(`${label}... `);
    try {
      const localPath = await generateAndSave(t.prompt, t.fileBase);
      await upsertAsset(conn, t.code, t.stage, t.assetType, localPath, t.prompt);
      console.log(`✓ ${localPath.split('/').pop()}`);
      success++;
    } catch (err) {
      console.log(`✗ ${err.message.substring(0, 80)}`);
      fail++;
    }
    await sleep(800);
  }

  await conn.end();

  console.log('\n========================================');
  console.log(`Done. Total: ${total}, Success: ${success}, Failed: ${fail}`);
  console.log('========================================\n');
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
