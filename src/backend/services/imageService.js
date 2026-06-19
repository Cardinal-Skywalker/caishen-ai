/**
 * Image Generation Service
 * Calls MiniMax image-01 API to generate fortune character / background / costume / accessory images
 * and all combinations thereof.
 * Downloads generated images to local public/uploads/fortune/ for offline serving.
 * Falls back to placeholder SVG data URLs when API key is not configured.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Local upload directory for generated images
const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads', 'fortune');
try {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
} catch (e) {
  console.warn('[imageService] Could not create upload dir:', e.message);
}

/**
 * Fortune character prompt templates per (code, stage).
 * These prompts are carefully crafted for Chinese mythological style.
 */
const FORTUNE_CHARACTER_PROMPTS = {
  zhaogongming: {
    1: 'A young Chinese deity apprentice in golden Han dynasty robe, holding a golden ingot, simple design, gold aura, ancient Chinese style, cartoon style, full body, white background',
    2: 'A Chinese fortune deity Zhao Gongming in elegant golden robe with a black beard, holding a golden whip, heroic pose, traditional Chinese painting style, full body, white background',
    3: 'The great Chinese god of wealth Zhao Gongming, dignified middle-aged man with long black beard, wearing luxurious gold and red dragon robe, riding a black tiger, holding a golden whip and iron cudgel, golden aura, traditional Chinese mythology style, full body, white background',
    4: 'Legendary Zhao Gongming the supreme god of wealth in majestic golden imperial dragon robe with jade crown, riding a golden qilin, surrounded by golden treasures and jade, divine golden light aura, traditional Chinese mythology art, full body, white background',
    5: 'The primordial god of wealth Zhao Gongming, celestial form with multiple golden arms holding treasures, glowing with cosmic golden light, surrounded by infinite gold and jade, ultra divine Chinese mythology art, full body, white background'
  },
  bigan: {
    1: 'A young Chinese scholar in simple blue Han robe, holding a bamboo scroll, modest appearance, traditional Chinese style, cartoon style, full body, white background',
    2: 'Chinese scholar Bi Gan, dignified man with kind face, wearing green official robe with jade pendant, holding a scroll of wisdom, gentle aura, traditional Chinese painting, full body, white background',
    3: 'The literati god of wealth Bi Gan, wise middle-aged man with calm expression, wearing green and gold scholar robe with crane embroidery, holding ruyi scepter, jade aura around him, traditional Chinese mythology, full body, white background',
    4: 'Ancient wise Bi Gan, the impartial god of commerce, wearing magnificent green and gold ceremonial robe with phoenix motifs, holding a golden scale of justice, jade green aura, traditional Chinese mythology art, full body, white background',
    5: 'The omniscient celestial scholar Bi Gan, radiant form with flowing green and gold robes glowing with jade light, surrounded by ancient scrolls and treasures, ultra divine Chinese mythology art, full body, white background'
  },
  guanyu: {
    1: 'A young Chinese warrior in red training robe, holding a simple spear, disciplined appearance, traditional Chinese style, cartoon style, full body, white background',
    2: 'Chinese warrior deity Guan Yu, strong man with long red beard, wearing green war robe with golden armor, holding a guandao (Chinese halberd), martial aura, traditional Chinese painting, full body, white background',
    3: 'The great warrior god of wealth Guan Yu, mighty figure with iconic long flowing red beard, wearing full green and gold armor with red cape, wielding the legendary Green Dragon Crescent Blade, golden red aura, traditional Chinese mythology, full body, white background',
    4: 'The divine Guan Yu in full legendary armor, riding a red hare, holding the青龙偃月刀 Green Dragon Blade, surrounded by loyal generals, golden imperial aura with red glow, traditional Chinese mythology art, full body, white background',
    5: 'The celestial form of Guan Yu the martial god, three heads and six arms manifestation in golden armor, wielding multiple divine weapons, glowing with righteous golden-red divine light, ultra divine Chinese mythology art, full body, white background'
  },
  chairong: {
    1: 'A young Chinese prince in simple yellow training robe, holding a royal seal, regal appearance, traditional Chinese style, cartoon style, full body, white background',
    2: 'Chinese emperor Chai Rong, handsome young ruler wearing yellow royal robe with dragon embroidery, holding imperial jade seal, golden aura, traditional Chinese painting, full body, white background',
    3: 'The imperial Chai Rong emperor of Later Zhou, dignified ruler in magnificent yellow and gold dragon robe, wearing emperor crown with jade beads, holding imperial jade seal and ruyi scepter, golden imperial aura, traditional Chinese mythology, full body, white background',
    4: 'The divine Emperor Chai Rong, glorious sovereign in radiant gold and crimson imperial dragon robe, surrounded by golden dragons and phoenixes, holding the divine imperial seal that radiates golden light, traditional Chinese mythology art, full body, white background',
    5: 'The heavenly sovereign Chai Rong, celestial emperor form in flowing gold imperial robes glowing with divine yellow light, surrounded by nine golden dragons, ultra divine Chinese mythology art, full body, white background'
  },
  wanghai: {
    1: 'A young Chinese merchant in simple brown hemp robe, holding a small abacus, energetic appearance, traditional Chinese style, cartoon style, full body, white background',
    2: 'Chinese merchant ancestor Wang Hai, clever trader wearing brown traveling robe with jade ornaments, holding a large bronze abacus, lively aura, traditional Chinese painting, full body, white background',
    3: 'The trade ancestor god Wang Hai, wise merchant wearing elegant blue and gold traveling merchant robe with cattle motifs, holding a divine bronze abacus that radiates wealth energy, blue water aura, traditional Chinese mythology, full body, white background',
    4: 'The divine trade ancestor Wang Hai, prosperous merchant in magnificent blue and gold ceremonial robe, riding a divine ox, holding overflowing treasure baskets and scrolls of trade routes, blue-green aura, traditional Chinese mythology art, full body, white background',
    5: 'The celestial trade god Wang Hai, radiant form in flowing blue and gold merchant robes glowing with prosperity light, surrounded by flowing trade goods and golden ingots, ultra divine Chinese mythology art, full body, white background'
  }
};

const BACKGROUND_PROMPTS = {
  palace: 'Ancient Chinese celestial palace with golden roofs, jade pillars, floating clouds, mystical fog, traditional Chinese mythological scenery, panoramic background, no characters',
  cave: 'Mystical Chinese mountain cave with glowing crystals, treasure chests, golden light streams, ancient stone carvings, traditional Chinese mythological scenery, panoramic background, no characters',
  bamboo: 'Tranquil Chinese bamboo forest with stone path, traditional wooden pavilion, misty mountains in background, soft sunlight, traditional Chinese scenery, panoramic background, no characters',
  ocean: 'Majestic Chinese dragon palace underwater with coral arches, golden treasures, mystical sea creatures, blue-green water rays, traditional Chinese mythological scenery, panoramic background, no characters',
  mountain: 'Misty Chinese sacred mountain with floating immortal islands, waterfalls, ancient pine trees, golden clouds, traditional Chinese mythological scenery, panoramic background, no characters',
  market: 'Bustling ancient Chinese marketplace with red lanterns, traditional shops, jade and silk goods, busy merchants, warm golden light, traditional Chinese scenery, panoramic background, no characters'
};

const COSTUME_PROMPTS = {
  dragon_robe: 'Ornate Chinese imperial dragon robe with golden dragons embroidered on red silk, traditional Chinese costume prop display, museum display, white background',
  phoenix_robe: 'Elegant Chinese phoenix robe with colorful phoenix embroidery on gold silk, traditional Chinese costume prop display, museum display, white background',
  jade_armor: 'Ancient Chinese jade warrior armor with gold accents, traditional Chinese costume prop display, museum display, white background',
  scholar_robe: 'Refined Chinese scholar robe in dark blue with crane embroidery, traditional Chinese costume prop display, museum display, white background',
  merchant_robe: 'Prosperous Chinese merchant ceremonial robe in brown and gold with coin motifs, traditional Chinese costume prop display, museum display, white background',
  celestial_robe: 'Divine Chinese celestial deity robe in white and gold with cloud patterns, traditional Chinese costume prop display, museum display, white background'
};

// Accessory / Weapon prompts
const ACCESSORY_PROMPTS = {
  golden_whip:    'A Chinese deity golden ceremonial whip with intricate dragon engravings, traditional Chinese weapon, white background',
  jade_ruyi:      'A Chinese jade ruyi scepter carved from pure white jade with green veins, traditional Chinese treasure, white background',
  guandao:        'A legendary Chinese Green Dragon Crescent Blade guandao, traditional Chinese weapon, white background',
  jade_seal:      'A Chinese imperial jade seal carved with dragon patterns, golden square base, traditional Chinese treasure, white background',
  abacus:         'A Chinese bronze abacus with golden beads, traditional merchant tool, white background',
  treasure_bowl:  'A Chinese treasure bowl (jubaopen) overflowing with golden ingots and gems, traditional Chinese treasure, white background',
  gold_gourd:     'A Chinese golden gourd talisman with mystical cloud engravings, traditional Chinese treasure, white background',
  heaven_sword:   'A Chinese celestial emperor sword with golden hilt and jade pommel, glowing divine aura, white background',
  chaos_pearl:    'A Chinese primordial chaos pearl glowing with cosmic light, floating in mystical energy, white background'
};

// Map shop item id to theme/style
// 映射实际 shop_items ID → asset_type code
// 背景 (category='background')
const BG_ITEM_MAP = {
  9: 'palace',       // 天宫背景
  10: 'mountain',    // 龙宫背景
  11: 'palace',      // 紫禁金殿
  12: 'mountain',    // 蓬莱仙岛
  13: 'cave',        // 财神庙
  14: 'palace',      // 天宫
  15: 'cave',        // 水晶宫殿
  16: 'palace',      // 九重天阙
  17: 'palace'       // 混沌金殿
};

// 服装 (category='costume')
const COSTUME_ITEM_MAP = {
  6: 'imperial_robe',    // 金元宝
  7: 'scholar_robe',     // 玉如意
  8: 'dragon_robe',      // 招财进宝
  18: 'imperial_robe',   // 黄金官服
  19: 'scholar_robe',    // 儒雅长袍
  20: 'jade_armor',       // 武圣战袍
  21: 'imperial_robe',   // 帝王龙袍
  22: 'dragon_robe',     // 商祖锦袍
  23: 'phoenix_robe',    // 凤羽霓裳
  24: 'jade_armor',       // 天将战甲
  25: 'dragon_robe',     // 紫金圣袍
  26: 'dragon_robe'      // 混沌道袍
};

// 配饰 (category='accessory')
const ACCESSORY_ITEM_MAP = {
  27: 'golden_whip',   // 金鞭
  28: 'jade_ruyi',     // 玉如意
  29: 'guandao',       // 青龙偃月刀
  30: 'jade_seal',     // 玉玺
  31: 'abacus',        // 青铜算盘
  32: 'treasure_bowl', // 聚宝盆
  33: 'golden_gourd',  // 金葫芦
  34: 'tian_di_sword', // 天帝剑
  35: 'chaos_pearl'    // 混沌珠
};

const ACCESSORY_NAMES = {
  golden_whip:    '金鞭',
  jade_ruyi:      '玉如意',
  guandao:        '青龙偃月刀',
  jade_seal:      '玉玺',
  abacus:         '青铜算盘',
  treasure_bowl:  '聚宝盆',
  gold_gourd:     '金葫芦',
  heaven_sword:   '天帝剑',
  chaos_pearl:    '混沌珠'
};

const COSTUME_NAMES = {
  dragon_robe:    '黄金官服',
  scholar_robe:   '儒雅长袍',
  jade_armor:     '武圣战袍',
  phoenix_robe:   '凤羽霓裳',
  merchant_robe:  '商祖锦袍',
  celestial_robe: '紫金圣袍/混沌道袍'
};

const BG_NAMES = {
  palace:    '紫禁金殿/天宫/九重天阙',
  cave:      '水晶宫殿/财神庙',
  mountain:  '蓬莱仙岛/混沌金殿'
};

/**
 * Build a combined character prompt that includes the fortune's base
 * description + any costume + any accessory + any background.
 */
function buildCombinedPrompt(fortuneCode, stage, bgTheme, costumeStyle, accStyle) {
  const base = FORTUNE_CHARACTER_PROMPTS[fortuneCode]?.[stage] || FORTUNE_CHARACTER_PROMPTS.zhaogongming[1];
  let additions = [];

  if (costumeStyle && COSTUME_PROMPTS[costumeStyle]) {
    // Extract a "wearing X" phrase instead of "display"
    const costumeText = COSTUME_PROMPTS[costumeStyle]
      .replace('traditional Chinese costume prop display, museum display, white background', '')
      .replace('Ornate', 'wearing an ornate')
      .replace('Elegant', 'wearing an elegant')
      .replace('Ancient', 'wearing ancient')
      .replace('Refined', 'wearing a refined')
      .replace('Prosperous', 'wearing a prosperous')
      .replace('Divine', 'wearing a divine');
    additions.push(costumeText.trim().replace(/,$/, ''));
  }

  if (accStyle && ACCESSORY_PROMPTS[accStyle]) {
    const accText = ACCESSORY_PROMPTS[accStyle]
      .replace('traditional Chinese weapon, white background', '')
      .replace('traditional Chinese treasure, white background', '')
      .replace(/^A Chinese /, 'holding a Chinese ');
    additions.push('and ' + accText.trim().replace(/,$/, ''));
  }

  let bgText = '';
  if (bgTheme && BACKGROUND_PROMPTS[bgTheme]) {
    bgText = ' standing in ' + BACKGROUND_PROMPTS[bgTheme]
      .replace('traditional Chinese mythological scenery, panoramic background, no characters', '')
      .replace('traditional Chinese scenery, panoramic background, no characters', '')
      .replace(/, /g, ' ')
      .toLowerCase();
  } else {
    bgText = ' standing on a soft golden gradient background';
  }

  return `${base}, ${additions.join(' ')}${bgText}, full body shot, highly detailed, traditional Chinese mythology art`;
}

/**
 * Get the character asset key (asset_type) for a given equipment combination.
 * Priority: most specific match > less specific > default character.
 */
function getAssetTypeKey(bgCode, costumeCode, accCode) {
  if (bgCode && costumeCode && accCode) return `bg_${bgCode}_cos_${costumeCode}_acc_${accCode}`;
  if (bgCode && costumeCode) return `bg_${bgCode}_cos_${costumeCode}`;
  if (bgCode && accCode) return `bg_${bgCode}_acc_${accCode}`;
  if (costumeCode && accCode) return `cos_${costumeCode}_acc_${accCode}`;
  if (bgCode) return `bg_${bgCode}`;
  if (costumeCode) return `cos_${costumeCode}`;
  if (accCode) return `acc_${accCode}`;
  return 'character';
}

/**
 * Call MiniMax image-01 API to generate an image, then download it locally.
 * @param {string} prompt - The text prompt
 * @param {string} fileBaseName - Local filename (without extension) for saving
 * @param {object} options - { aspectRatio, model, apiKey, apiEndpoint }
 * @returns {Promise<{success: boolean, url?: string, localPath?: string, error?: string}>}
 */
async function callImageAPI(prompt, fileBaseName, options = {}) {
  const {
    aspectRatio = process.env.MINIMAX_IMAGE_ASPECT_RATIO || '1:1',
    model = process.env.MINIMAX_IMAGE_MODEL || 'image-01',
    apiKey = process.env.MINIMAX_IMAGE_API_KEY,
    apiEndpoint = process.env.MINIMAX_API_ENDPOINT || 'https://api.minimaxi.com/v1/image_generation'
  } = options;

  if (!apiKey) {
    console.warn('[imageService] MINIMAX_IMAGE_API_KEY not configured, using placeholder');
    return {
      success: false,
      url: null,
      error: 'API key not configured',
      placeholder: true
    };
  }

  try {
    console.log('[imageService] Calling MiniMax image API...');
    const response = await fetch(apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        prompt,
        aspect_ratio: aspectRatio,
        response_format: 'url'
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[imageService] API error:', response.status, errorText);
      return {
        success: false,
        error: `API error: ${response.status}: ${errorText.substring(0, 200)}`,
        placeholder: true
      };
    }

    const data = await response.json();
    console.log('[imageService] API response keys:', Object.keys(data));

    // MiniMax returns: { base_resp: {status_code, status_msg}, data: { image_urls: [...] } }
    let imageUrl = null;
    if (data.base_resp && data.base_resp.status_code !== 0) {
      console.error('[imageService] API returned error:', data.base_resp);
      return { success: false, error: data.base_resp.status_msg || 'API error', placeholder: true };
    }
    if (data.data?.image_urls?.[0]) {
      imageUrl = data.data.image_urls[0];
    } else if (data.image_url) {
      imageUrl = data.image_url;
    } else if (data.data?.image_url) {
      imageUrl = data.data.image_url;
    } else if (Array.isArray(data) && data[0]?.url) {
      imageUrl = data[0].url;
    }

    if (!imageUrl) {
      return {
        success: false,
        error: 'No image URL in response: ' + JSON.stringify(data).slice(0, 200),
        placeholder: true
      };
    }

    // Download and save locally
    const localPath = await downloadImage(imageUrl, fileBaseName);
    if (!localPath) {
      // Fallback to remote URL if download fails
      return { success: true, url: imageUrl };
    }
    return { success: true, url: localPath, localPath };
  } catch (err) {
    console.error('[imageService] Request failed:', err);
    return {
      success: false,
      error: err.message,
      placeholder: true
    };
  }
}

/**
 * Download image from URL to local public/uploads/fortune/ directory.
 * Returns the public path (e.g. /uploads/fortune/xxx.png) or null on failure.
 */
async function downloadImage(url, baseName) {
  try {
    console.log('[imageService] Downloading image from', url.substring(0, 80) + '...');
    const response = await fetch(url, { timeout: 30000 });
    if (!response.ok) {
      console.error('[imageService] Download failed:', response.status);
      return null;
    }
    const contentType = response.headers.get('content-type') || 'image/png';
    let ext = '.png';
    if (contentType.includes('jpeg') || contentType.includes('jpg')) ext = '.jpg';
    else if (contentType.includes('webp')) ext = '.webp';
    else if (contentType.includes('png')) ext = '.png';

    const buffer = Buffer.from(await response.arrayBuffer());
    const safeBase = baseName.replace(/[^a-z0-9_-]/gi, '_');
    const fileName = `${safeBase}_${Date.now().toString(36)}${ext}`;
    const filePath = path.join(UPLOAD_DIR, fileName);
    fs.writeFileSync(filePath, buffer);
    const publicPath = `/uploads/fortune/${fileName}`;
    console.log(`[imageService] Saved to ${publicPath} (${buffer.length} bytes)`);
    return publicPath;
  } catch (err) {
    console.error('[imageService] Download error:', err.message);
    return null;
  }
}

/**
 * Generate character image for a specific fortune and stage.
 */
async function generateCharacterImage(fortuneCode, stage, options = {}) {
  const promptSet = FORTUNE_CHARACTER_PROMPTS[fortuneCode];
  if (!promptSet) {
    return { success: false, error: `Unknown fortune code: ${fortuneCode}` };
  }
  const prompt = promptSet[stage];
  if (!prompt) {
    return { success: false, error: `Unknown stage: ${stage}` };
  }

  const fileBaseName = `char_${fortuneCode}_stage${stage}`;
  const result = await callImageAPI(prompt, fileBaseName, options);
  return {
    ...result,
    prompt
  };
}

/**
 * Generate background image by theme key.
 */
async function generateBackgroundImage(theme, options = {}) {
  const prompt = BACKGROUND_PROMPTS[theme];
  if (!prompt) {
    return { success: false, error: `Unknown background theme: ${theme}` };
  }

  const fileBaseName = `bg_${theme}`;
  const result = await callImageAPI(prompt, fileBaseName, { aspectRatio: '16:9', ...options });
  return { ...result, prompt };
}

/**
 * Generate costume image by style key.
 */
async function generateCostumeImage(style, options = {}) {
  const prompt = COSTUME_PROMPTS[style];
  if (!prompt) {
    return { success: false, error: `Unknown costume style: ${style}` };
  }

  const fileBaseName = `costume_${style}`;
  const result = await callImageAPI(prompt, fileBaseName, options);
  return { ...result, prompt };
}

/**
 * Generate a combined character image that includes:
 * - Base character (fortune + stage)
 * - Optional costume
 * - Optional accessory
 * - Optional background
 *
 * Used for both the per-equipment images stored in fortune_assets
 * and for the displayed "current" image in /api/fortune-assets/visual.
 */
async function generateCombinedImage(fortuneCode, stage, opts = {}) {
  const { bgCode = null, costumeCode = null, accCode = null, apiKey, apiEndpoint, model } = opts;
  const prompt = buildCombinedPrompt(fortuneCode, stage, bgCode, costumeCode, accCode);

  // Build filename that matches asset_type key for clean storage
  const assetType = getAssetTypeKey(
    bgCode ? BG_ITEM_MAP[bgCode] || bgCode : null,
    costumeCode ? COSTUME_ITEM_MAP[costumeCode] || costumeCode : null,
    accCode ? ACCESSORY_ITEM_MAP[accCode] || accCode : null
  );
  const fileBaseName = `combo_${fortuneCode}_s${stage}_${assetType}`;
  const result = await callImageAPI(prompt, fileBaseName, { apiKey, apiEndpoint, model });
  return { ...result, prompt, assetType };
}

/**
 * Generate accessory image by style key.
 */
async function generateAccessoryImage(style, options = {}) {
  const prompt = ACCESSORY_PROMPTS[style];
  if (!prompt) {
    return { success: false, error: `Unknown accessory style: ${style}` };
  }
  const fileBaseName = `acc_${style}`;
  const result = await callImageAPI(prompt, fileBaseName, options);
  return { ...result, prompt };
}

/**
 * Build a placeholder image URL using SVG with distinct per-fortune and per-stage visuals.
 * Used when API key is not configured or balance is insufficient.
 */
function getPlaceholderUrl(type, code, stage) {
  // Per-fortune visual config
  const FORTUNE_VISUALS = {
    zhaogongming: { emoji: '🧧', name: '赵公明', primary: '#FFD700', secondary: '#B8860B', accent: '#FF4500' },
    bigan:        { emoji: '👴', name: '比干',   primary: '#4CAF50', secondary: '#2E7D32', accent: '#1B5E20' },
    guanyu:       { emoji: '⚔️', name: '关羽',   primary: '#E53935', secondary: '#B71C1C', accent: '#7F0000' },
    chairong:     { emoji: '👑', name: '柴荣',   primary: '#FFB300', secondary: '#FF6F00', accent: '#E65100' },
    wanghai:      { emoji: '📈', name: '王亥',   primary: '#1976D2', secondary: '#0D47A1', accent: '#01579B' }
  };

  // Per-stage decorations (overlay complexity)
  const STAGE_DECOR = {
    1: { aura: 0,   extra: '' },
    2: { aura: 1,   extra: '✨' },
    3: { aura: 2,   extra: '✨🌟' },
    4: { aura: 3,   extra: '✨🌟💫' },
    5: { aura: 4,   extra: '✨🌟💫🌈' }
  };

  const v = FORTUNE_VISUALS[code] || FORTUNE_VISUALS.zhaogongming;
  const stageInfo = STAGE_DECOR[stage] || STAGE_DECOR[1];

  let svg;
  if (type === 'background') {
    svg = buildBackgroundSvg(v, code, stage);
  } else if (type === 'costume') {
    svg = buildCostumeSvg(v, code, stage);
  } else {
    svg = buildCharacterSvg(v, code, stage, stageInfo);
  }
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function buildCharacterSvg(v, code, stage, stageInfo) {
  const auraOpacity = 0.15 + stageInfo.aura * 0.12;
  const auraSize = 200 + stageInfo.aura * 30;
  const auraOffset = (512 - auraSize) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="${v.primary}"/>
      <stop offset="100%" stop-color="${v.secondary}"/>
    </radialGradient>
    <radialGradient id="aura" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${v.accent}" stop-opacity="${auraOpacity}"/>
      <stop offset="100%" stop-color="${v.accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  ${stageInfo.aura > 0 ? `<circle cx="256" cy="256" r="${auraSize / 2}" fill="url(#aura)"/>` : ''}
  <text x="256" y="280" font-size="200" text-anchor="middle" dominant-baseline="central">${v.emoji}</text>
  <text x="256" y="120" font-size="48" text-anchor="middle" fill="#fff" font-family="serif" font-weight="bold" stroke="${v.secondary}" stroke-width="2">${v.name}</text>
  <text x="256" y="440" font-size="32" text-anchor="middle" fill="#fff" font-family="serif">第 ${stage} 阶 ${stageInfo.extra}</text>
</svg>`;
}

function buildBackgroundSvg(v, code, stage) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="288" viewBox="0 0 512 288">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${v.primary}" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="${v.secondary}" stop-opacity="0.9"/>
    </linearGradient>
  </defs>
  <rect width="512" height="288" fill="url(#bg)"/>
  <text x="256" y="160" font-size="120" text-anchor="middle" dominant-baseline="central">🏯</text>
  <text x="256" y="260" font-size="24" text-anchor="middle" fill="#fff" font-family="serif">${code}-bg-s${stage}</text>
</svg>`;
}

function buildCostumeSvg(v, code, stage) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#fff"/>
  <text x="256" y="280" font-size="180" text-anchor="middle" dominant-baseline="central">${v.emoji}</text>
  <text x="256" y="120" font-size="32" text-anchor="middle" fill="${v.secondary}" font-family="serif">${v.name}服装</text>
  <text x="256" y="440" font-size="24" text-anchor="middle" fill="#666" font-family="serif">${code}-s${stage}</text>
</svg>`;
}

module.exports = {
  callImageAPI,
  generateCharacterImage,
  generateBackgroundImage,
  generateCostumeImage,
  generateAccessoryImage,
  generateCombinedImage,
  buildCombinedPrompt,
  getAssetTypeKey,
  getPlaceholderUrl,
  FORTUNE_CHARACTER_PROMPTS,
  BACKGROUND_PROMPTS,
  COSTUME_PROMPTS,
  ACCESSORY_PROMPTS,
  BG_ITEM_MAP,
  COSTUME_ITEM_MAP,
  ACCESSORY_ITEM_MAP
};
