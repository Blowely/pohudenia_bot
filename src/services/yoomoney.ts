import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

export interface PaymentData {
  amount: number;
  description: string;
  returnUrl: string;
  paymentId: string;
}

export class YooMoneyService {
  private static readonly CLIENT_ID = process.env.YOOMONEY_CLIENT_ID || '';
  private static readonly SECRET = process.env.YOOMONEY_SECRET || '';
  private static readonly WALLET_ID = process.env.YOOMONEY_WALLET_ID || '';
  private static readonly REDIRECT_URI = process.env.YOOMONEY_REDIRECT_URI || '';

  static generatePaymentUrl(data: PaymentData): string {
    const params = new URLSearchParams({
      receiver: this.WALLET_ID,
      'quickpay-form': 'button',
      'payment-type': 'AC',
      sum: data.amount.toString(),
      label: data.paymentId,
      'successURL': data.returnUrl,
    });

    return `https://yoomoney.ru/quickpay/confirm.xml?${params.toString()}`;
  }

  static verifyPayment(notification: any): boolean {
    // Проверка подписи уведомления от Юмани
    const { notification_type, operation_id, amount, currency, datetime, sender, codepro, label, sha1_hash } = notification;

    if (notification_type !== 'p2p-incoming') {
      return false;
    }

    const string = `${notification_type}&${operation_id}&${amount}&${currency}&${datetime}&${sender}&${codepro}&${this.SECRET}&${label}`;
    const hash = crypto.createHash('sha1').update(string).digest('hex');

    return hash === sha1_hash;
  }

  static getPaymentIdFromLabel(label: string): string {
    return label;
  }
}

