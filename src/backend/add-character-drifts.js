/**
 * Add character_drifts table to database
 */
const mysql = require('mysql2/promise');
require('dotenv').config();

async function addTable() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  try {
    // Create table
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS character_drifts (
        id INT PRIMARY KEY AUTO_INCREMENT,
        fortune_id INT NOT NULL,
        drift_type VARCHAR(50) NOT NULL,
        seriousness_change DECIMAL(4,2) DEFAULT 0.00,
        affinity_change DECIMAL(4,2) DEFAULT 0.00,
        fortune_rating_change DECIMAL(4,2) DEFAULT 0.00,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    console.log('Table character_drifts created');

    // Create indexes
    await conn.execute('CREATE INDEX idx_character_drifts_fortune ON character_drifts(fortune_id)');
    console.log('Index idx_character_drifts_fortune created');

    await conn.execute('CREATE INDEX idx_character_drifts_created ON character_drifts(created_at)');
    console.log('Index idx_character_drifts_created created');

    console.log('Done!');
  } catch (e) {
    console.error(e.message);
  } finally {
    await conn.end();
  }
}

addTable().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });