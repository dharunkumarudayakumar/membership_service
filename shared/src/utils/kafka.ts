import { Kafka, Producer, Consumer, KafkaMessage } from 'kafkajs';
import { logger } from './logger';

export interface KafkaConfig {
  clientId: string;
  brokers: string[];
}

export interface KafkaMessageData {
  type: string;
  data: any;
  timestamp: string;
  correlationId?: string;
}

class KafkaService {
  private kafka: Kafka;
  private producer: Producer;
  private consumers: Map<string, Consumer> = new Map();

  constructor(config: KafkaConfig) {
    this.kafka = new Kafka({
      clientId: config.clientId,
      brokers: config.brokers,
      retry: {
        initialRetryTime: 100,
        retries: 8
      }
    });

    this.producer = this.kafka.producer();
  }

  async connect(): Promise<void> {
    try {
      await this.producer.connect();
      logger.info('Kafka producer connected successfully');
    } catch (error) {
      logger.error('Failed to connect Kafka producer:', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    try {
      await this.producer.disconnect();
      
      // Disconnect all consumers
      for (const consumer of this.consumers.values()) {
        await consumer.disconnect();
      }
      this.consumers.clear();
      
      logger.info('Kafka connections closed');
    } catch (error) {
      logger.error('Error disconnecting Kafka:', error);
    }
  }

  async publishMessage(topic: string, message: KafkaMessageData): Promise<void> {
    try {
      await this.producer.send({
        topic,
        messages: [
          {
            key: message.type,
            value: JSON.stringify(message),
            timestamp: Date.now()
          }
        ]
      });
      
      logger.info('Message published successfully', {
        topic,
        messageType: message.type,
        correlationId: message.correlationId
      });
    } catch (error) {
      logger.error('Failed to publish message:', error);
      throw error;
    }
  }

  async subscribeToTopic(
    topic: string, 
    groupId: string, 
    handler: (message: KafkaMessageData) => Promise<void>
  ): Promise<void> {
    const consumer = this.kafka.consumer({ groupId });
    this.consumers.set(topic, consumer);

    try {
      await consumer.connect();
      await consumer.subscribe({ topic, fromBeginning: false });

      await consumer.run({
        eachMessage: async ({ topic, partition, message }) => {
          try {
            const messageData: KafkaMessageData = JSON.parse(message.value?.toString() || '{}');
            
            logger.info('Processing Kafka message', {
              topic,
              partition,
              messageType: messageData.type,
              correlationId: messageData.correlationId
            });

            await handler(messageData);
          } catch (error) {
            logger.error('Error processing Kafka message:', error);
            // In production, you might want to implement dead letter queue
          }
        }
      });

      logger.info('Kafka consumer started successfully', { topic, groupId });
    } catch (error) {
      logger.error('Failed to start Kafka consumer:', error);
      throw error;
    }
  }

  async createTopicIfNotExists(topic: string, partitions: number = 1): Promise<void> {
    try {
      const admin = this.kafka.admin();
      await admin.connect();
      
      const topics = await admin.listTopics();
      if (!topics.includes(topic)) {
        await admin.createTopics({
          topics: [{ topic, numPartitions: partitions }]
        });
        logger.info('Kafka topic created', { topic, partitions });
      }
      
      await admin.disconnect();
    } catch (error) {
      logger.error('Failed to create Kafka topic:', error);
      throw error;
    }
  }
}

// Singleton instance
let kafkaService: KafkaService | null = null;

export const initializeKafka = (config: KafkaConfig): KafkaService => {
  if (!kafkaService) {
    kafkaService = new KafkaService(config);
  }
  return kafkaService;
};

export const getKafkaService = (): KafkaService => {
  if (!kafkaService) {
    throw new Error('Kafka service not initialized. Call initializeKafka() first.');
  }
  return kafkaService;
};

// Predefined topics
export const KAFKA_TOPICS = {
  DISCOUNT_APPLIED: 'discount-applied',
  MEMBERSHIP_CREATED: 'membership-created',
  MEMBERSHIP_EXPIRED: 'membership-expired',
  NOTIFICATION_SENT: 'notification-sent'
} as const; 