import { pool } from '../config/database';

export interface OrderData {
  user_id: number;
  package_type: 'basic' | 'premium';
  amount: number;
  payment_id?: string;
  payment_status?: 'pending' | 'paid' | 'failed';
  yoomoney_payment_id?: string;
}

export class Order {
  static async create(data: OrderData) {
    const result = await pool.query(
      `INSERT INTO orders (user_id, package_type, amount, payment_status, payment_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        data.user_id,
        data.package_type,
        data.amount,
        data.payment_status || 'pending',
        data.payment_id,
      ]
    );
    return result.rows[0];
  }

  static async findByPaymentId(paymentId: string) {
    const result = await pool.query(
      'SELECT * FROM orders WHERE payment_id = $1',
      [paymentId]
    );
    return result.rows[0] || null;
  }

  static async updatePaymentStatus(
    paymentId: string,
    status: 'pending' | 'paid' | 'failed',
    yoomoneyPaymentId?: string
  ) {
    const result = await pool.query(
      `UPDATE orders 
       SET payment_status = $1, yoomoney_payment_id = $2, updated_at = CURRENT_TIMESTAMP
       WHERE payment_id = $3
       RETURNING *`,
      [status, yoomoneyPaymentId, paymentId]
    );
    return result.rows[0];
  }
}

