import { Sequelize } from 'sequelize-typescript';
import { config } from './index';
import { logger } from './logger';
import { models } from '@/models';

const modelsArray = models;

export const sequelize = new Sequelize({
  host: config.database.host,
  port: config.database.port,
  database: config.database.database,
  username: config.database.username,
  password: config.database.password,
  dialect: 'postgres',
  models: modelsArray,
  logging: (msg) => logger.debug(msg),
  pool: {
    max: 100,
    min: 5,
    acquire: 30000,
    idle: 10000,
  },
  define: {
    timestamps: true,
    underscored: true,
    paranoid: true,
  },
});

export const connectDatabase = async (): Promise<void> => {
  try {
    await sequelize.authenticate();
    logger.info('Database connection established successfully');

    if (config.env === 'development') {
      await sequelize.sync({ alter: true });
      logger.info('Database models synchronized');
    } else {
      await sequelize.sync();
    }
  } catch (error) {
    logger.error('Unable to connect to the database:', error);
    throw error;
  }
};
