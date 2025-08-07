import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { logger } from '../shared/src/utils/logger';
import { db, DatabaseConfig } from '../shared/src/database/connection';
import { initializeKafka, KAFKA_TOPICS } from '../shared/src/utils/kafka';
import notificationRoutes from './routes/notificationRoutes';
import { NotificationService } from './services/notificationService';
import { errorHandler } from './middleware/errorHandler';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3005;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Body parsing middleware
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Logging middleware
app.use(morgan('combined', {
  stream: {
    write: (message: string) => logger.info(message.trim())
  }
}));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    service: 'notification-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// API routes
app.use('/api/notifications', notificationRoutes);

// Error handling middleware
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

async function startServer() {
  try {
    // Initialize database connection
    const dbConfig: DatabaseConfig = {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '3306'),
      user: process.env.DB_USER || 'membership_user',
      password: process.env.DB_PASSWORD || 'membership_password',
      database: process.env.DB_NAME || 'membership_db'
    };

    await db.connect(dbConfig);
    logger.info('Database connected successfully');

    // Initialize Kafka
    const kafkaConfig = {
      clientId: 'notification-service',
      brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(',')
    };

    const kafkaService = initializeKafka(kafkaConfig);
    await kafkaService.connect();
    logger.info('Kafka connected successfully');

    // Create required Kafka topics
    await kafkaService.createTopicIfNotExists(KAFKA_TOPICS.DISCOUNT_APPLIED);
    await kafkaService.createTopicIfNotExists(KAFKA_TOPICS.MEMBERSHIP_CREATED);
    await kafkaService.createTopicIfNotExists(KAFKA_TOPICS.MEMBERSHIP_EXPIRED);

    // Subscribe to Kafka topics
    await kafkaService.subscribeToTopic(
      KAFKA_TOPICS.DISCOUNT_APPLIED,
      'notification-service-discount',
      async (message) => {
        try {
          if (message.type === 'discount_applied') {
            await NotificationService.sendDiscountNotification(message.data);
          }
        } catch (error) {
          logger.error('Error processing discount applied message:', error);
        }
      }
    );

    await kafkaService.subscribeToTopic(
      KAFKA_TOPICS.MEMBERSHIP_CREATED,
      'notification-service-membership',
      async (message) => {
        try {
          if (message.type === 'membership_created') {
            await NotificationService.sendWelcomeNotification(message.data);
          }
        } catch (error) {
          logger.error('Error processing membership created message:', error);
        }
      }
    );

    await kafkaService.subscribeToTopic(
      KAFKA_TOPICS.MEMBERSHIP_EXPIRED,
      'notification-service-expired',
      async (message) => {
        try {
          if (message.type === 'membership_expired') {
            await NotificationService.sendExpiryNotification(message.data);
          }
        } catch (error) {
          logger.error('Error processing membership expired message:', error);
        }
      }
    );

    // Start server
    app.listen(PORT, () => {
      logger.info(`Notification Service started on port ${PORT}`);
    });

  } catch (error) {
    logger.error('Failed to start Notification Service:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  await db.disconnect();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  await db.disconnect();
  process.exit(0);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

startServer(); 