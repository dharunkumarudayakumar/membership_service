import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { logger } from '../shared/src/utils/logger';
import { db, DatabaseConfig } from '../shared/src/database/connection';
import { initializeKafka } from '../shared/src/utils/kafka';
import customerRoutes from './routes/customerRoutes';
import { errorHandler } from './middleware/errorHandler';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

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
    service: 'customer-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// API routes
app.use('/api/customers', customerRoutes);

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
      clientId: 'customer-service',
      brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(',')
    };

    const kafkaService = initializeKafka(kafkaConfig);
    await kafkaService.connect();
    logger.info('Kafka connected successfully');

    // Create required Kafka topics
    await kafkaService.createTopicIfNotExists('membership-created');
    await kafkaService.createTopicIfNotExists('customer-updated');

    // Start server
    app.listen(PORT, () => {
      logger.info(`Customer Service started on port ${PORT}`);
    });

  } catch (error) {
    logger.error('Failed to start Customer Service:', error);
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