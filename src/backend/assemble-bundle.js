#!/usr/bin/env node
/**
 * 打包 deploy-bundle（不修改任何业务数据）
 * 产物: deploy-bundle/caigod-deploy-latest/
 *   - backend/                  后端代码（剔除 node_modules、.env、上传图）
 *   - frontend-dist/            前端构建产物
 *   - database/                 数据库 dump (CREATE + INSERT)
 *   - public-uploads/           上传的图片（600 张，约 154M）
 *   - DEPLOY_MANUAL.md          操作手册
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const BUNDLE = path.join(ROOT, 'deploy-bundle', 'caigod-deploy-latest');

function rimraf(p) {
  if (!fs.existsSync(p)) return;
  fs.rmSync(p, { recursive: true, force: true });
}
function copyDir(src, dst, ignore = []) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (ignore.includes(e.name)) continue;
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d, ignore);
    else fs.copyFileSync(s, d);
  }
}

console.log('--- 1. 清理旧的 bundle（保留 database/） ---');
if (fs.existsSync(BUNDLE)) {
  for (const sub of fs.readdirSync(BUNDLE)) {
    if (sub === 'database') continue;  // 保留 dump
    rimraf(path.join(BUNDLE, sub));
  }
} else {
  fs.mkdirSync(BUNDLE, { recursive: true });
}

console.log('--- 2. 复制 backend (剔除 node_modules / .env / scripts) ---');
const backendSrc = path.join(ROOT, 'src', 'backend');
const backendDst = path.join(BUNDLE, 'backend');
copyDir(backendSrc, backendDst, ['node_modules', '.env', 'package-lock.json', 'verification', 'scripts']);

console.log('--- 2b. 复制 scripts/ 到顶层 (对应 /var/www/caigod/scripts) ---');
const scriptsSrc = path.join(ROOT, 'src', 'backend', 'scripts');
const scriptsDst = path.join(BUNDLE, 'scripts');
if (fs.existsSync(scriptsSrc)) {
  copyDir(scriptsSrc, scriptsDst);
}
// 保留 .env.example 风格的模板
if (fs.existsSync(path.join(backendSrc, '.env'))) {
  const envContent = fs.readFileSync(path.join(backendSrc, '.env'), 'utf8');
  const masked = envContent
    .replace(/^DB_PASSWORD=.*$/m, 'DB_PASSWORD=YOUR_DB_PASSWORD')
    .replace(/^JWT_SECRET=.*$/m, 'JWT_SECRET=YOUR_JWT_SECRET')
    .replace(/^LLM_API_KEY=.*$/m, 'LLM_API_KEY=YOUR_LLM_API_KEY')
    .replace(/^MINIMAX_IMAGE_API_KEY=.*$/m, 'MINIMAX_IMAGE_API_KEY=YOUR_IMAGE_API_KEY');
  fs.writeFileSync(path.join(backendDst, '.env.example'), masked);
}

console.log('--- 3. 复制 frontend dist ---');
const distSrc = path.join(ROOT, 'src', 'frontend', 'dist');
const distDst = path.join(BUNDLE, 'frontend-dist');
if (fs.existsSync(distSrc)) {
  copyDir(distSrc, distDst);
} else {
  console.log('   ⚠️ dist 不存在，跳过');
}

console.log('--- 4. 跳过 public-uploads 独立副本（已在 backend/public/ 中） ---');
// uploads 已包含在 backend/public/uploads/，与 server.js 的 express.static('public') 一致

console.log('--- 5. database 目录已有 dump ---');
const dbDir = path.join(BUNDLE, 'database');
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

console.log('--- 6. 统计 ---');
function dirSize(p) {
  if (!fs.existsSync(p)) return 0;
  let total = 0;
  for (const e of fs.readdirSync(p, { withFileTypes: true })) {
    const f = path.join(p, e.name);
    if (e.isDirectory()) total += dirSize(f);
    else total += fs.statSync(f).size;
  }
  return total;
}
function fmtSize(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(2) + ' KB';
  if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(2) + ' MB';
  return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
}
for (const sub of ['backend', 'frontend-dist', 'database', 'scripts']) {
  const p = path.join(BUNDLE, sub);
  if (fs.existsSync(p)) {
    console.log('  ' + sub + ': ' + fmtSize(dirSize(p)));
  }
}
console.log('✅ 打包目录就绪: ' + BUNDLE);
