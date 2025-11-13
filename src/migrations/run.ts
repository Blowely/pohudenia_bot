import { readFileSync } from 'fs';
import { join } from 'path';
import { pool } from '../config/database';
import dotenv from 'dotenv';

dotenv.config();

async function runMigrations() {
  try {
    const migrationFile = readFileSync(
      join(__dirname, '001_create_tables.sql'),
      'utf-8'
    );
    
    await pool.query(migrationFile);
    console.log('Migrations completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('Migration error:', error);
    process.exit(1);
  }
}

runMigrations();

