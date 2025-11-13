import { Router, Request, Response } from 'express';
import TelegramBot from 'node-telegram-bot-api';
import { Order } from '../models/Order';
import { User } from '../models/User';
import { YooMoneyService } from '../services/yoomoney';
import { UserState } from '../bot/states';

export function paymentRouter(bot: TelegramBot) {
  const router = Router();

  // Webhook от Юмани для уведомлений о платежах
  router.post('/webhook', async (req: Request, res: Response) => {
    try {
      const notification = req.body;

      if (!YooMoneyService.verifyPayment(notification)) {
        return res.status(400).send('Invalid signature');
      }

      const paymentId = YooMoneyService.getPaymentIdFromLabel(notification.label);
      const order = await Order.findByPaymentId(paymentId);

      if (!order) {
        return res.status(404).send('Order not found');
      }

      if (notification.notification_type === 'p2p-incoming' && parseFloat(notification.amount) >= order.amount) {
        await Order.updatePaymentStatus(
          paymentId,
          'paid',
          notification.operation_id
        );

        const user = await User.findById(order.user_id);

        if (user) {
          await User.update(user.telegram_id, { state: UserState.COMPLETED });

          const packageInfo = order.package_type === 'basic'
            ? '✅ Ваш базовый пакет активирован!\n\nВы получили:\n• Полную диету\n• План питания на месяц\n\nСпасибо за покупку!'
            : '✅ Ваш премиум пакет активирован!\n\nВы получили:\n• Подробный подбор меню\n• Доступ к личному нутрициологу\n• Персональные рекомендации\n\nСпасибо за покупку!';

          await bot.sendMessage(user.telegram_id, packageInfo);
        }
      }

      res.status(200).send('OK');
    } catch (error) {
      console.error('Payment webhook error:', error);
      res.status(500).send('Internal error');
    }
  });

  // Страница успешной оплаты
  router.get('/success', (req: Request, res: Response) => {
    res.send(`
      <html>
        <head>
          <title>Оплата успешна</title>
          <meta charset="UTF-8">
        </head>
        <body>
          <h1>✅ Оплата успешно завершена!</h1>
          <p>Вернитесь в Telegram, чтобы получить доступ к диете.</p>
        </body>
      </html>
    `);
  });

  return router;
}

