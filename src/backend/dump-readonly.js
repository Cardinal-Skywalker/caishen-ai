#!/usr/bin/env node
/**
 * 只读数据库导出脚本
 * 严格只使用 SELECT 和 SHOW，禁止任何修改语句
 * 生成 deploy-bundle/caigod-deploy-latest/database/dump-caigod_app-YYYYMMDD-HHMMSS.sql
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: __dirname + '/.env' });

const DUMP_DIR = path.join(__dirname, '..', '..', 'deploy-bundle', 'caigod-deploy-latest', 'database');

function sqlEscape(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (v instanceof Date) return "'" + v.toISOString().slice(0, 19).replace('T', ' ') + "'";
  if (typeof v === 'object') {
    const j = JSON.stringify(v);
    return "'" + j.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  }
  return "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r') + "'";
}

async function main() {
  if (!fs.existsSync(DUMP_DIR)) fs.mkdirSync(DUMP_DIR, { recursive: true });

  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 15);
  const filePath = path.join(DUMP_DIR, 'dump-caigod_app-' + stamp + '.sql');

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    charset: 'utf8mb4'
  });

  // 只读：SHOW + SELECT
  const [tables] = await conn.query('SHOW TABLES');
  const tableKey = Object.keys(tables[0])[0];
  const tableNames = tables.map(r => r[tableKey]);
  console.log('发现 ' + tableNames.length + ' 张表');

  const out = fs.createWriteStream(filePath, { encoding: 'utf8' });
  const dbName = process.env.DB_NAME;
  out.write('-- ==========================================================\n');
  out.write('-- caigod_app 完整数据库导出（结构 + 数据）\n');
  out.write('-- 导出时间: ' + new Date().toISOString() + '\n');
  out.write('-- 数据库 : ' + dbName + '\n');
  out.write('-- 来源库 : ' + process.env.DB_HOST + ':' + process.env.DB_PORT + '\n');
  out.write('-- ==========================================================\n\n');
  out.write('CREATE DATABASE IF NOT EXISTS `' + dbName + '` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;\n');
  out.write('USE `' + dbName + '`;\n\n');
  out.write('SET FOREIGN_KEY_CHECKS=0;\n\n');

  for (const t of tableNames) {
    console.log('  - 导出表 ' + t);
    // SHOW CREATE TABLE
    const [create] = await conn.query('SHOW CREATE TABLE `' + t + '`');
    const createSql = create[0]['Create Table'];
    out.write('-- ----------------------------\n-- Table: ' + t + '\n-- ----------------------------\n');
    out.write('DROP TABLE IF EXISTS `' + t + '`;\n');
    out.write(createSql + ';\n\n');

    // SELECT 全部数据
    const [rows] = await conn.query('SELECT * FROM `' + t + '`');
    if (rows.length === 0) {
      out.write('-- (空表)\n\n');
      continue;
    }
    const cols = Object.keys(rows[0]);
    const colList = cols.map(c => '`' + c + '`').join(', ');
    out.write('INSERT INTO `' + t + '` (' + colList + ') VALUES\n');
    const values = rows.map(row => {
      const vals = cols.map(c => sqlEscape(row[c])).join(', ');
      return '  (' + vals + ')';
    });
    out.write(values.join(',\n'));
    out.write(';\n\n');
  }

  out.write('SET FOREIGN_KEY_CHECKS=1;\n');
  out.write('-- 导出完成：' + new Date().toISOString() + '\n');
  out.end();

  await new Promise(r => out.on('finish', r));
  await conn.end();

  const stat = fs.statSync(filePath);
  console.log('\n✅ 导出完成: ' + filePath);
  console.log('   文件大小: ' + (stat.size / 1024).toFixed(2) + ' KB');
}

main().catch(e => { console.error('❌ 导出失败:', e.message); process.exit(1); });
