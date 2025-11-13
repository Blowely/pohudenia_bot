import { pool } from '../config/database';

export interface UserData {
  telegram_id: number;
  username?: string;
  first_name?: string;
  last_name?: string;
  age?: number;
  gender?: string;
  weight?: number;
  waist?: number;
  hips?: number;
  state?: string;
}

export class User {
  static async findById(id: number) {
    const result = await pool.query(
      'SELECT * FROM users WHERE id = $1',
      [id]
    );
    return result.rows[0] || null;
  }

  static async findByTelegramId(telegramId: number) {
    const result = await pool.query(
      'SELECT * FROM users WHERE telegram_id = $1',
      [telegramId]
    );
    return result.rows[0] || null;
  }

  static async create(data: UserData) {
    const result = await pool.query(
      `INSERT INTO users (telegram_id, username, first_name, last_name, age, gender, weight, state)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        data.telegram_id,
        data.username,
        data.first_name,
        data.last_name,
        data.age,
        data.gender,
        data.weight,
        data.state || 'start',
      ]
    );
    return result.rows[0];
  }

  static async update(telegramId: number, data: Partial<UserData>) {
    const fields: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) {
        fields.push(`${key} = $${paramCount}`);
        values.push(value);
        paramCount++;
      }
    });

    if (fields.length === 0) return null;

    fields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(telegramId);

    const result = await pool.query(
      `UPDATE users SET ${fields.join(', ')} WHERE telegram_id = $${paramCount} RETURNING *`,
      values
    );
    return result.rows[0];
  }
}

