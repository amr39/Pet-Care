const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3000,
  baseUrl: process.env.BASE_URL || 'http://localhost:3000',
  db: {
    client: process.env.DB_CLIENT || 'sqlite',
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'petcare_db',
    sqliteFile: process.env.DB_FILE || path.resolve(__dirname, '../../database/petcare.sqlite'),
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev_fallback_secret_key_petcare_2026',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  cookieSecret: process.env.COOKIE_SECRET || 'dev_cookie_secret_key_123',
  payment: {
    provider: process.env.PAYMENT_PROVIDER || 'mock_sandbox',
    stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  },
};
