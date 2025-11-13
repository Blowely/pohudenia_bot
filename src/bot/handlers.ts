import TelegramBot from 'node-telegram-bot-api';
import { User, UserData } from '../models/User';
import { Order } from '../models/Order';
import { UserState } from './states';
import { YooMoneyService } from '../services/yoomoney';

const WELCOME_MESSAGE = `🌟 Добро пожаловать! 🌟

Я - ваш персональный нутрициолог, и я помогу вам достичь идеальной фигуры!

📊 Результаты наших клиенток:

✨ Мария, 28 лет: -12 кг за 2 месяца
   "Не верила, что так быстро похудею! Меню было вкусным и сытным, голодать не пришлось. Теперь чувствую себя уверенно!"

✨ Анна, 35 лет: -8 кг за 1.5 месяца
   "За такой короткий срок сбросила лишнее! Кожа подтянулась, энергии стало больше. Очень довольна результатом!"

✨ Елена, 32 года: -15 кг за 3 месяца
   "Мечтала похудеть годами, а получилось всего за 3 месяца! Индивидуальный подход сработал на 100%!"

✨ Ольга, 26 лет: -10 кг за 2 месяца
   "Быстро, эффективно и без стресса! Меню подобрали идеально под мой образ жизни. Рекомендую всем!"

Все они получили индивидуальные меню и достигли потрясающих результатов! 💪

Готовы начать свой путь к идеальной фигуре?`;

const LOADING_MESSAGES = [
  '📊 Анализирую ваши данные...',
  '🍎 Подбираю оптимальное меню...',
  '⚖️ Учитываю ваши особенности...',
  '✨ Формирую индивидуальный план...',
  '🎯 Почти готово...',
];

export class BotHandlers {
  private bot: TelegramBot;

  constructor(bot: TelegramBot) {
    this.bot = bot;
  }

  async handleStart(msg: TelegramBot.Message) {
    const chatId = msg.chat.id;
    const telegramId = msg.from?.id;

    if (!telegramId) return;

    let user = await User.findByTelegramId(telegramId);

    if (!user) {
      user = await User.create({
        telegram_id: telegramId,
        username: msg.from?.username,
        first_name: msg.from?.first_name,
        last_name: msg.from?.last_name,
        state: UserState.WAITING_AGE,
      });
    } else {
      await User.update(telegramId, { state: UserState.WAITING_AGE });
    }

    // Отправляем приветственное сообщение
    await this.bot.sendMessage(chatId, WELCOME_MESSAGE);
    
    // Небольшая пауза перед следующим сообщением
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Просим рассказать о себе
    await this.bot.sendMessage(
      chatId,
      'Для подбора индивидуального меню мне нужно узнать немного о вас.\n\n📝 Сколько вам лет?',
      {
        reply_markup: {
          remove_keyboard: true,
        },
      }
    );
  }

  async handleMessage(msg: TelegramBot.Message) {
    const chatId = msg.chat.id;
    const telegramId = msg.from?.id;
    const text = msg.text;

    if (!telegramId || !text) return;

    const user = await User.findByTelegramId(telegramId);
    if (!user) {
      await this.handleStart(msg);
      return;
    }

    switch (user.state) {
      case UserState.WAITING_AGE:
        await this.handleAge(chatId, telegramId, text);
        break;
      case UserState.WAITING_GENDER:
        await this.handleGender(chatId, telegramId, text);
        break;
      case UserState.WAITING_WEIGHT:
        await this.handleWeight(chatId, telegramId, text);
        break;
      case UserState.WAITING_WAIST:
        await this.handleWaist(chatId, telegramId, text);
        break;
      case UserState.WAITING_HIPS:
        await this.handleHips(chatId, telegramId, text);
        break;
      default:
        break;
    }
  }

  private async handleAge(chatId: number, telegramId: number, text: string) {
    const age = parseInt(text);
    if (isNaN(age) || age < 10 || age > 120) {
      await this.bot.sendMessage(chatId, 'Пожалуйста, введите корректный возраст (число от 10 до 120)');
      return;
    }

    await User.update(telegramId, { age, state: UserState.WAITING_GENDER });
    await this.bot.sendMessage(
      chatId,
      'Какой у вас пол? (Мужской/Женский)',
      {
        reply_markup: {
          keyboard: [
            [{ text: 'Мужской' }, { text: 'Женский' }],
          ],
          resize_keyboard: true,
        },
      }
    );
  }

  private async handleGender(chatId: number, telegramId: number, text: string) {
    const gender = text.toLowerCase();
    if (gender !== 'мужской' && gender !== 'женский') {
      await this.bot.sendMessage(chatId, 'Пожалуйста, выберите пол из предложенных вариантов');
      return;
    }

    await User.update(telegramId, { gender: text, state: UserState.WAITING_WEIGHT });
    await this.bot.sendMessage(
      chatId,
      'Какой у вас вес? (в кг, например: 65.5)',
      {
        reply_markup: {
          remove_keyboard: true,
        },
      }
    );
  }

  private async handleWeight(chatId: number, telegramId: number, text: string) {
    const weight = parseFloat(text.replace(',', '.'));
    if (isNaN(weight) || weight < 30 || weight > 300) {
      await this.bot.sendMessage(chatId, 'Пожалуйста, введите корректный вес (от 30 до 300 кг)');
      return;
    }

    await User.update(telegramId, { weight, state: UserState.MENU_SELECTION });
    await this.showLoadingAndMenu(chatId, telegramId);
  }

  private async handleWaist(chatId: number, telegramId: number, text: string) {
    const waist = parseFloat(text.replace(',', '.'));
    if (isNaN(waist) || waist < 40 || waist > 200) {
      await this.bot.sendMessage(chatId, 'Пожалуйста, введите корректный объем талии (от 40 до 200 см)');
      return;
    }

    await User.update(telegramId, { waist, state: UserState.WAITING_HIPS });
    await this.bot.sendMessage(chatId, 'Какой у вас объем бедер? (в см, например: 95)');
  }

  private async handleHips(chatId: number, telegramId: number, text: string) {
    const hips = parseFloat(text.replace(',', '.'));
    if (isNaN(hips) || hips < 50 || hips > 200) {
      await this.bot.sendMessage(chatId, 'Пожалуйста, введите корректный объем бедер (от 50 до 200 см)');
      return;
    }

    await User.update(telegramId, { hips, state: UserState.MENU_SELECTION });
    await this.showLoadingAndMenu(chatId, telegramId, true);
  }

  private async showLoadingAndMenu(chatId: number, telegramId: number, isPremium: boolean = false) {
    // Начальное сообщение о загрузке
    const loadingMsg = await this.bot.sendMessage(chatId, '⏳ Подбираю для вас индивидуальное меню...\n\nЭто займет несколько секунд...');

    // Имитация загрузки с обновлением сообщения
    for (let i = 0; i < LOADING_MESSAGES.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      try {
        await this.bot.editMessageText(
          `⏳ Подбираю для вас индивидуальное меню...\n\n${LOADING_MESSAGES[i]}`,
          {
            chat_id: chatId,
            message_id: loadingMsg.message_id,
          }
        );
      } catch (e) {
        // Если не удалось отредактировать, отправляем новое сообщение
        await this.bot.sendMessage(chatId, LOADING_MESSAGES[i]);
      }
    }

    // Финальная пауза
    await new Promise(resolve => setTimeout(resolve, 1500));

    const user = await User.findByTelegramId(telegramId);
    if (!user) return;

    // Удаляем сообщение о загрузке и показываем результат
    try {
      await this.bot.deleteMessage(chatId, loadingMsg.message_id);
    } catch (e) {
      // Игнорируем ошибку удаления
    }

    await this.bot.sendMessage(
      chatId,
      '✅ Индивидуальная диета подобрана!\n\n🎉 На основе ваших данных я подготовил персональный план питания, который поможет вам достичь желаемого результата!\n\nВыберите подходящий вариант:',
      {
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: '💰 Базовый пакет - 399₽',
                callback_data: 'package_basic',
              },
            ],
            [
              {
                text: '💎 Премиум пакет - 799₽',
                callback_data: 'package_premium',
              },
            ],
          ],
        },
      }
    );
  }

  async handleCallbackQuery(query: TelegramBot.CallbackQuery) {
    const chatId = query.message?.chat.id;
    const telegramId = query.from.id;
    const data = query.data;

    if (!chatId || !data) return;

    if (data.startsWith('package_')) {
      const packageType = data.replace('package_', '') as 'basic' | 'premium';
      await this.handlePackageSelection(chatId, telegramId, packageType);
    } else if (data.startsWith('pay_')) {
      const paymentId = data.replace('pay_', '');
      await this.handlePayment(chatId, telegramId, paymentId);
    }
  }

  private async handlePackageSelection(
    chatId: number,
    telegramId: number,
    packageType: 'basic' | 'premium'
  ) {
    const user = await User.findByTelegramId(telegramId);
    if (!user) return;

    if (packageType === 'premium' && (!user.waist || !user.hips)) {
      await User.update(telegramId, { state: UserState.WAITING_WAIST });
      await this.bot.sendMessage(chatId, 'Для премиум пакета нужны дополнительные данные.\n\nКакой у вас объем талии? (в см, например: 75)');
      return;
    }

    const amount = packageType === 'basic' ? 399 : 799;
    const paymentId = `payment_${telegramId}_${Date.now()}`;

    const order = await Order.create({
      user_id: user.id,
      package_type: packageType,
      amount,
      payment_id: paymentId,
      payment_status: 'pending',
    });

    const returnUrl = `${process.env.TELEGRAM_WEBHOOK_URL || 'https://your-domain.com'}/payment/success?payment_id=${paymentId}`;
    const paymentUrl = YooMoneyService.generatePaymentUrl({
      amount,
      description: `Оплата ${packageType === 'basic' ? 'базового' : 'премиум'} пакета диеты`,
      returnUrl,
      paymentId,
    });

    await User.update(telegramId, { state: UserState.PAYMENT });

    const packageDescription = packageType === 'basic'
      ? 'Базовый пакет (399₽):\n• Полная диета\n• Без поддержки нутрициолога'
      : 'Премиум пакет (799₽):\n• Подробный подбор меню\n• Доступ к личному нутрициологу\n• Персональные рекомендации';

    await this.bot.sendMessage(
      chatId,
      `${packageDescription}\n\nДля оплаты нажмите на кнопку ниже:`,
      {
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: '💳 Оплатить через Юмани',
                url: paymentUrl,
              },
            ],
          ],
        },
      }
    );
  }

  private async handlePayment(chatId: number, telegramId: number, paymentId: string) {
    // Обработка подтверждения оплаты
    await this.bot.sendMessage(chatId, 'Проверяю статус оплаты...');
  }
}

