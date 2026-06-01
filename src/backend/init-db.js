/**
 * Database Initialization Script
 * Creates the database and runs schema
 */

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function initDatabase() {
  // Connect without database first to create it
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456'
  });

  const dbName = process.env.DB_NAME || 'caigod_app';

  try {
    // Create database if not exists
    console.log(`Creating database ${dbName}...`);
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${dbName} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    console.log(`Database ${dbName} created or already exists.`);

    // Use the database
    await connection.query(`USE ${dbName}`);

    // Read and split schema file into individual statements
    const schemaPath = path.join(__dirname, 'database', 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');

    // Remove USE statement from schema (we're already using it)
    const statements = schema
      .replace(/^USE .*;$/gm, '')
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    console.log(`Executing ${statements.length} SQL statements...`);

    for (const stmt of statements) {
      if (stmt) {
        try {
          // Use query instead of execute for DDL statements
          await connection.query(stmt);
        } catch (err) {
          // Ignore duplicate key errors, they are expected on re-run
          if (err.code !== 'ER_TABLE_EXISTS_ERROR' && !err.message.includes('Duplicate')) {
            console.error(`Error executing: ${stmt.substring(0, 50)}...`);
            console.error(err.message);
          }
        }
      }
    }

    console.log('Database schema initialized successfully!');

    // Verify tables
    const [tables] = await connection.query('SHOW TABLES');
    console.log('\nCreated tables:');
    for (const table of tables) {
      const tableName = Object.values(table)[0];
      console.log(`  - ${tableName}`);
    }

  } catch (error) {
    console.error('Database initialization error:', error.message);
    throw error;
  } finally {
    await connection.end();
  }
}

// Run if called directly
if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '.env') });
  initDatabase()
    .then(() => {
      console.log('\n✓ Database initialization complete!');
      process.exit(0);
    })
    .catch(err => {
      console.error('\n✗ Initialization failed:', err.message);
      process.exit(1);
    });
}

module.exports = { initDatabase };