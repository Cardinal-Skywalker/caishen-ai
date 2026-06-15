/**
 * One-shot script to generate all fortune / background / costume images
 * via MiniMax image-01 API and save them locally + update DB.
 *
 * Usage: node scripts/generate-all-images.js
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const https = require('https');
const http = require('http');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const API_KEY = process.env.MINIMAX_IMAGE_API_KEY;
const API_ENDPOINT = process.env.MINIMAX_API_ENDPOINT || 'https://api.minimaxi.com/v1/image_generation';
const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads', 'fortune');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ============================================================
// 1. CHARACTER PROMPTS — 5 fortunes × 5 stages
// ============================================================
const CHARACTER_PROMPTS = {
  zhaogongming: {
    1: 'A young Chinese deity apprentice in golden Han dynasty robe, holding a small golden ingot, simple round face, traditional Chinese style, cartoon style, full body, white background, no other characters',
    2: 'Chinese fortune deity Zhao Gongming in elegant golden robe with long black beard, holding a golden whip, heroic pose, full body, white background, no other characters',
    3: 'The great Chinese god of wealth Zhao Gongming, dignified middle-aged man with long flowing black beard, wearing luxurious gold and red dragon-embroidered robe, holding a golden iron whip, golden aura, traditional Chinese mythology painting style, full body, white background, no other characters',
    4: 'Legendary Zhao Gongming the supreme god of wealth, majestic form in golden imperial dragon robe with jade crown, holding a golden ruyi scepter and iron whip, surrounded by golden treasures, divine golden light aura, traditional Chinese mythology art, full body, white background, no other characters',
    5: 'The primordial god of wealth Zhao Gongming, celestial form glowing with cosmic golden light, wearing ornate golden ceremonial armor with multiple treasures visible, surrounded by infinite gold ingots and jade, ultra divine Chinese mythology art, full body, white background, no other characters'
  },
  bigan: {
    1: 'A young Chinese scholar in simple blue Han dynasty robe, holding a bamboo scroll, modest kind face, traditional Chinese style, cartoon style, full body, white background, no other characters',
    2: 'Chinese scholar Bi Gan, dignified man with kind expression, wearing green official robe with jade pendant, holding a scroll of wisdom, gentle aura, full body, white background, no other characters',
    3: 'The literati god of wealth Bi Gan, wise middle-aged man with calm serene face, wearing green and gold scholar robe with crane embroidery, holding a jade ruyi scepter, jade green aura, traditional Chinese mythology painting, full body, white background, no other characters',
    4: 'Ancient wise Bi Gan the impartial god of commerce, wearing magnificent green and gold ceremonial robe with phoenix motifs, holding a golden scale of justice, jade green aura, traditional Chinese mythology art, full body, white background, no other characters',
    5: 'The omniscient celestial scholar Bi Gan, radiant form with flowing green and gold robes glowing with jade light, holding ancient scrolls, surrounded by floating books and treasures, ultra divine Chinese mythology art, full body, white background, no other characters'
  },
  guanyu: {
    1: 'A young Chinese warrior in red training robe, holding a simple spear, disciplined serious face, traditional Chinese style, cartoon style, full body, white background, no other characters',
    2: 'Chinese warrior deity Guan Yu, strong man with iconic long red beard, wearing green war robe with golden armor pieces, holding a guandao halberd, martial aura, full body, white background, no other characters',
    3: 'The great warrior god of wealth Guan Yu, mighty figure with iconic long flowing red beard, wearing full green and gold armor with red cape, wielding the legendary Green Dragon Crescent Blade, golden red aura, traditional Chinese mythology painting, full body, white background, no other characters',
    4: 'The divine Guan Yu in full legendary armor, riding a red warhorse, holding the Green Dragon Crescent Blade raised, surrounded by loyal generals, golden imperial aura with red glow, traditional Chinese mythology art, full body, white background, no other characters',
    5: 'The celestial form of Guan Yu the martial god, glowing with righteous golden-red divine light, in magnificent golden armor with red cape flowing, holding the Green Dragon Blade pointed upward, ultra divine Chinese mythology art, full body, white background, no other characters'
  },
  chairong: {
    1: 'A young Chinese prince in simple yellow training robe, holding a small royal seal, regal calm face, traditional Chinese style, cartoon style, full body, white background, no other characters',
    2: 'Chinese emperor Chai Rong, handsome young ruler wearing yellow royal robe with dragon embroidery, holding imperial jade seal, golden aura, full body, white background, no other characters',
    3: 'The imperial Chai Rong emperor of Later Zhou, dignified ruler in magnificent yellow and gold dragon robe, wearing emperor crown with jade beads, holding imperial jade seal and ruyi scepter, golden imperial aura, traditional Chinese mythology painting, full body, white background, no other characters',
    4: 'The divine Emperor Chai Rong, glorious sovereign in radiant gold and crimson imperial dragon robe, surrounded by golden dragons and phoenixes, holding the divine imperial seal that radiates golden light, traditional Chinese mythology art, full body, white background, no other characters',
    5: 'The heavenly sovereign Chai Rong, celestial emperor form in flowing gold imperial robes glowing with divine yellow light, holding the imperial jade seal radiating power, surrounded by nine golden dragons, ultra divine Chinese mythology art, full body, white background, no other characters'
  },
  wanghai: {
    1: 'A young Chinese merchant in simple brown hemp robe, holding a small abacus, energetic clever face, traditional Chinese style, cartoon style, full body, white background, no other characters',
    2: 'Chinese merchant ancestor Wang Hai, clever trader wearing brown traveling robe with jade ornaments, holding a large bronze abacus, lively aura, full body, white background, no other characters',
    3: 'The trade ancestor god Wang Hai, wise merchant wearing elegant blue and gold traveling merchant robe with cattle motifs, holding a divine bronze abacus that radiates wealth energy, blue water aura, traditional Chinese mythology painting, full body, white background, no other characters',
    4: 'The divine trade ancestor Wang Hai, prosperous merchant in magnificent blue and gold ceremonial robe, holding overflowing treasure baskets and scrolls of trade routes, blue-green aura, traditional Chinese mythology art, full body, white background, no other characters',
    5: 'The celestial trade god Wang Hai, radiant form in flowing blue and gold merchant robes glowing with prosperity light, holding treasure and abacus, surrounded by flowing trade goods and golden ingots, ultra divine Chinese mythology art, full body, white background, no other characters'
  }
};

// ============================================================
// 2. SHOP ITEM MAPPING — which background theme / costume style
// ============================================================
const SHOP_ITEM_PROMPTS = {
  // Backgrounds
  21: { type: 'background', theme: 'palace',  name: '紫禁金殿', prompt: 'Majestic Chinese imperial palace with golden roofs and red pillars, jade floors, mystical fog, traditional Chinese celestial scenery, panoramic background, no characters' },
  22: { type: 'background', theme: 'mountain', name: '蓬莱仙岛', prompt: 'Mystical floating Chinese island with misty mountains, waterfalls, ancient pine trees, golden clouds, celestial scenery, panoramic background, no characters' },
  23: { type: 'background', theme: 'cave',    name: '财神庙',     prompt: 'Traditional Chinese fortune temple with golden altar, incense smoke, red lanterns, stone lions, traditional Chinese architecture, panoramic background, no characters' },
  24: { type: 'background', theme: 'palace',  name: '天宫',       prompt: 'Celestial Chinese heavenly palace with floating jade pavilions, golden clouds, mystical aura, panoramic background, no characters' },
  25: { type: 'background', theme: 'cave',    name: '水晶宫殿',   prompt: 'Crystalline Chinese crystal palace with glowing gems, jade pillars, golden light streams, panoramic background, no characters' },
  26: { type: 'background', theme: 'palace',  name: '九重天阙',   prompt: 'Highest celestial Chinese heavenly palace with golden towers piercing through nine layers of clouds, divine light, panoramic background, no characters' },
  27: { type: 'background', theme: 'mountain', name: '混沌金殿',   prompt: 'Primordial golden Chinese shrine at the dawn of creation, surrounded by cosmic clouds and golden light, panoramic background, no characters' },
  // Costumes
  28: { type: 'costume', style: 'dragon_robe',   name: '黄金官服', prompt: 'Ornate Chinese imperial dragon robe with golden dragons embroidered on red silk, traditional Chinese costume display, museum showcase, white background' },
  29: { type: 'costume', style: 'scholar_robe', name: '儒雅长袍', prompt: 'Refined Chinese scholar robe in dark blue with crane embroidery, traditional Chinese costume display, museum showcase, white background' },
  30: { type: 'costume', style: 'jade_armor',   name: '武圣战袍', prompt: 'Ancient Chinese jade warrior armor with gold accents and red cape, traditional Chinese costume display, museum showcase, white background' },
  31: { type: 'costume', style: 'dragon_robe',  name: '帝王龙袍', prompt: 'Imperial Chinese emperor dragon robe with nine golden dragons on yellow silk, traditional Chinese costume display, museum showcase, white background' },
  32: { type: 'costume', style: 'merchant_robe',name: '商祖锦袍', prompt: 'Prosperous Chinese merchant ceremonial robe in brown and gold with coin motifs, traditional Chinese costume display, museum showcase, white background' },
  33: { type: 'costume', style: 'phoenix_robe', name: '凤羽霓裳', prompt: 'Elegant Chinese phoenix robe with colorful phoenix embroidery on gold silk, traditional Chinese costume display, museum showcase, white background' },
  34: { type: 'costume', style: 'jade_armor',   name: '天将战甲', prompt: 'Divine Chinese celestial warrior armor with jade inlays and gold trim, traditional Chinese costume display, museum showcase, white background' },
  35: { type: 'costume', style: 'celestial_robe',name: '紫金圣袍', prompt: 'Divine Chinese sage robe in purple and gold with cloud patterns and celestial motifs, traditional Chinese costume display, museum showcase, white background' },
  36: { type: 'costume', style: 'celestial_robe',name: '混沌道袍', prompt: 'Primordial Chinese celestial sage robe with cosmic patterns in white and gold, traditional Chinese costume display, museum showcase, white background' }
};

// ============================================================
// API call helpers
// ============================================================
function callImageAPI(prompt, aspectRatio = '1:1') {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({
      model: 'image-01',
      prompt,
      aspect_ratio: aspectRatio,
      response_format: 'url'
    });
    const url = new URL(API_ENDPOINT);
    const opts = {
      method: 'POST',
      hostname: url.hostname,
      path: url.pathname,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Length': Buffer.byteLength(data)
      }
    };
    const req = https.request(opts, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          if (json.base_resp && json.base_resp.status_code !== 0) {
            return reject(new Error(`API ${json.base_resp.status_code}: ${json.base_resp.status_msg}`));
          }
          const imageUrl = json.data?.image_urls?.[0] || json.image_url;
          if (!imageUrl) return reject(new Error('No image URL in response: ' + body.substring(0, 200)));
          resolve(imageUrl);
        } catch (e) {
          reject(new Error('Parse error: ' + e.message + ' - body: ' + body.substring(0, 200)));
        }
      });
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function downloadImage(url, destPath) {
  return new Promise((resolve, reject) => {
    const proto = url.startsWith('https') ? https : http;
    proto.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        // Follow redirect
        return downloadImage(res.headers.location, destPath).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error('HTTP ' + res.statusCode));
      }
      const file = fs.createWriteStream(destPath);
      res.pipe(file);
      file.on('finish', () => file.close(resolve));
      file.on('error', reject);
    }).on('error', reject);
  });
}

function getExt(url) {
  if (url.includes('.jpeg') || url.includes('.jpg')) return '.jpg';
  if (url.includes('.png')) return '.png';
  if (url.includes('.webp')) return '.webp';
  return '.jpg';
}

async function generateAndSave(prompt, fileBase, aspectRatio = '1:1') {
  console.log(`  → Generating: ${fileBase} ...`);
  try {
    const remoteUrl = await callImageAPI(prompt, aspectRatio);
    const ext = getExt(remoteUrl);
    const fileName = `${fileBase}_${Date.now().toString(36)}${ext}`;
    const filePath = path.join(UPLOAD_DIR, fileName);
    await downloadImage(remoteUrl, filePath);
    const stat = fs.statSync(filePath);
    console.log(`    ✓ Saved ${fileName} (${(stat.size / 1024).toFixed(1)}KB)`);
    return `/uploads/fortune/${fileName}`;
  } catch (err) {
    console.log(`    ✗ FAILED: ${err.message}`);
    return null;
  }
}

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ============================================================
// Main
// ============================================================
async function main() {
  console.log('\n========================================');
  console.log('  财神形象批量生成 - MiniMax image-01');
  console.log('========================================\n');

  if (!API_KEY) {
    console.error('ERROR: MINIMAX_IMAGE_API_KEY not set in .env');
    process.exit(1);
  }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME, charset: 'utf8mb4_unicode_ci'
  });

  // ----- 1. Generate 25 character images -----
  console.log('[1/3] Generating 25 character images (5 财神 × 5 阶段)...\n');
  let charSuccess = 0, charFail = 0;

  for (const [code, stages] of Object.entries(CHARACTER_PROMPTS)) {
    for (const [stage, prompt] of Object.entries(stages)) {
      const localPath = await generateAndSave(prompt, `char_${code}_stage${stage}`, '1:1');
      if (localPath) {
        // Upsert into fortune_assets
        const [existing] = await conn.query(
          'SELECT id FROM fortune_assets WHERE fortune_code = ? AND stage = ? AND asset_type = ? AND is_default = 1',
          [code, parseInt(stage), 'character']
        );
        if (existing.length > 0) {
          await conn.query(
            'UPDATE fortune_assets SET image_url = ?, prompt_text = ?, generated_at = NOW() WHERE id = ?',
            [localPath, prompt, existing[0].id]
          );
        } else {
          await conn.query(
            'INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, prompt_text, is_default) VALUES (?, ?, ?, ?, ?, 1)',
            [code, parseInt(stage), 'character', localPath, prompt]
          );
        }
        charSuccess++;
      } else {
        charFail++;
      }
      await sleep(800); // Rate limit
    }
  }

  console.log(`\n  Character: ${charSuccess} success, ${charFail} failed\n`);

  // ----- 2. Generate 16 background/costume images -----
  console.log('[2/3] Generating 16 background/costume images...\n');
  let itemSuccess = 0, itemFail = 0;

  for (const [itemId, info] of Object.entries(SHOP_ITEM_PROMPTS)) {
    const aspectRatio = info.type === 'background' ? '16:9' : '1:1';
    const localPath = await generateAndSave(info.prompt, `shop_${info.type}_${info.name}`, aspectRatio);
    if (localPath) {
      // Update shop_items
      if (info.type === 'background') {
        await conn.query('UPDATE shop_items SET background_image_url = ? WHERE id = ?', [localPath, parseInt(itemId)]);
      } else {
        await conn.query('UPDATE shop_items SET preview_image_url = ? WHERE id = ?', [localPath, parseInt(itemId)]);
      }
      itemSuccess++;
    } else {
      itemFail++;
    }
    await sleep(800);
  }

  console.log(`\n  Shop items: ${itemSuccess} success, ${itemFail} failed\n`);

  // ----- 3. Summary -----
  console.log('[3/3] Verification...\n');
  const [fortuneAssets] = await conn.query(
    'SELECT fortune_code, stage, LEFT(image_url, 40) as url FROM fortune_assets WHERE is_default = 1 ORDER BY fortune_code, stage'
  );
  console.log(`  fortune_assets rows: ${fortuneAssets.length}`);
  fortuneAssets.forEach(r => console.log(`    ${r.fortune_code} stage ${r.stage} → ${r.url}...`));

  const [shopImages] = await conn.query(
    'SELECT id, name, LEFT(background_image_url, 40) as bg, LEFT(preview_image_url, 40) as prev FROM shop_items WHERE background_image_url IS NOT NULL OR preview_image_url IS NOT NULL ORDER BY id'
  );
  console.log(`\n  shop_items with images: ${shopImages.length}`);
  shopImages.forEach(r => console.log(`    ID ${r.id} ${r.name} → bg:${r.bg || 'null'} prev:${r.prev || 'null'}`));

  await conn.end();

  console.log('\n========================================');
  console.log(`Done. Characters: ${charSuccess}/${charSuccess + charFail}, Shop items: ${itemSuccess}/${itemSuccess + itemFail}`);
  console.log(`Files saved to: ${UPLOAD_DIR}`);
  console.log('========================================');
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
