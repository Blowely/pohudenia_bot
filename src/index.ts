import express from 'express';
import TelegramBot from 'node-telegram-bot-api';
import dotenv from 'dotenv';
import { initDatabase } from './config/database';
import { BotHandlers } from './bot/handlers';
import { paymentRouter } from './routes/payment';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Инициализация бота
const botToken = process.env.TELEGRAM_BOT_TOKEN;
if (!botToken) {
  throw new Error('TELEGRAM_BOT_TOKEN is not set');
}

const bot = new TelegramBot(botToken, { polling: true });
const handlers = new BotHandlers(bot);

// Регистрация обработчиков бота
bot.onText(/\/start/, (msg) => handlers.handleStart(msg));
bot.on('message', (msg) => handlers.handleMessage(msg));
bot.on('callback_query', (query) => handlers.handleCallbackQuery(query));

// Роуты
app.use('/payment', paymentRouter(bot));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Запуск сервера
async function start() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      console.log(`Bot is ready!`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();

