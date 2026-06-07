import dotenv from 'dotenv';

dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3001', 10),

  database: {
    url: process.env.DATABASE_URL,
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5432', 10),
    username: process.env.DATABASE_USER || 'wuxia',
    password: process.env.DATABASE_PASSWORD || 'wuxia123',
    database: process.env.DATABASE_NAME || 'wuxia_sect',
  },

  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    poolSize: parseInt(process.env.REDIS_POOL_SIZE || '50', 10),
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'wuxia-secret-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  security: {
    saltRounds: parseInt(process.env.SALT_ROUNDS || '10', 10),
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  },

  server: {
    maxConnections: parseInt(process.env.MAX_CONNECTIONS || '1000', 10),
  },

  game: {
    maxDisciplesPerSect: 100,
    maxBuildings: 4,
    buildingMaxLevel: 10,
    maxSkillsPerDisciple: 10,
    taskTimeoutHours: 24,
    warPreparationMinutes: 30,
    priceHistoryDays: 7,
  },
};
