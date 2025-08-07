import { db } from '../../shared/src/database/connection';
import { logger } from '../../shared/src/utils/logger';
import { getKafkaService, KAFKA_TOPICS } from '../../shared/src/utils/kafka';

export interface ValidationRequest {
  customerEmail: string;
  companyId: number;
  transactionAmount?: number;
}

export interface ValidationResponse {
  isValid: boolean;
  customer?: {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
    membership_status: string;
    discount_percentage: number;
    membership_end_date?: Date;
  };
  discountAmount?: number;
  finalAmount?: number;
  message: string;
}

export interface Customer {
  id: number;
  company_id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  membership_status: 'active' | 'inactive' | 'expired';
  membership_start_date?: Date;
  membership_end_date?: Date;
  discount_percentage: number;
  created_at: Date;
  updated_at: Date;
}

export class ValidationService {
  static async validateMembership(request: ValidationRequest): Promise<ValidationResponse> {
    try {
      const { customerEmail, companyId, transactionAmount = 0 } = request;

      // Find customer by email and company
      const customer = await this.findCustomerByEmailAndCompany(customerEmail, companyId);
      
      if (!customer) {
        return {
          isValid: false,
          message: 'Customer not found or not a member of this company'
        };
      }

      // Check if membership is active
      if (customer.membership_status !== 'active') {
        return {
          isValid: false,
          customer: {
            id: customer.id,
            email: customer.email,
            first_name: customer.first_name,
            last_name: customer.last_name,
            membership_status: customer.membership_status,
            discount_percentage: customer.discount_percentage,
            membership_end_date: customer.membership_end_date
          },
          message: `Membership is ${customer.membership_status}`
        };
      }

      // Check if membership has expired
      if (customer.membership_end_date && new Date() > customer.membership_end_date) {
        // Update membership status to expired
        await this.updateMembershipStatus(customer.id, 'expired');
        
        return {
          isValid: false,
          customer: {
            id: customer.id,
            email: customer.email,
            first_name: customer.first_name,
            last_name: customer.last_name,
            membership_status: 'expired',
            discount_percentage: customer.discount_percentage,
            membership_end_date: customer.membership_end_date
          },
          message: 'Membership has expired'
        };
      }

      // Calculate discount
      const discountAmount = (transactionAmount * customer.discount_percentage) / 100;
      const finalAmount = transactionAmount - discountAmount;

      // Record the transaction
      await this.recordTransaction(customer.id, companyId, transactionAmount, discountAmount);

      // Publish Kafka message for discount applied
      await this.publishDiscountApplied(customer, companyId, transactionAmount, discountAmount);

      logger.info('Membership validation successful', {
        customerId: customer.id,
        companyId,
        discountAmount,
        transactionAmount
      });

      return {
        isValid: true,
        customer: {
          id: customer.id,
          email: customer.email,
          first_name: customer.first_name,
          last_name: customer.last_name,
          membership_status: customer.membership_status,
          discount_percentage: customer.discount_percentage,
          membership_end_date: customer.membership_end_date
        },
        discountAmount,
        finalAmount,
        message: `Valid membership. Discount of ${customer.discount_percentage}% applied.`
      };
    } catch (error) {
      logger.error('Error validating membership:', error);
      throw error;
    }
  }

  static async findCustomerByEmailAndCompany(email: string, companyId: number): Promise<Customer | null> {
    try {
      const sql = 'SELECT * FROM customers WHERE email = ? AND company_id = ?';
      const result = await db.query<Customer>(sql, [email, companyId]);
      return result.length > 0 ? result[0] : null;
    } catch (error) {
      logger.error('Error finding customer by email and company:', error);
      throw error;
    }
  }

  static async updateMembershipStatus(customerId: number, status: string): Promise<void> {
    try {
      const sql = `
        UPDATE customers 
        SET membership_status = ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `;
      await db.query(sql, [status, customerId]);
      logger.info('Membership status updated', { customerId, status });
    } catch (error) {
      logger.error('Error updating membership status:', error);
      throw error;
    }
  }

  static async recordTransaction(
    customerId: number, 
    companyId: number, 
    amount: number, 
    discountAmount: number
  ): Promise<void> {
    try {
      const sql = `
        INSERT INTO membership_transactions (
          customer_id, company_id, transaction_type, amount, discount_amount, description
        ) VALUES (?, ?, ?, ?, ?, ?)
      `;
      
      const description = `Discount applied: ${discountAmount.toFixed(2)} on transaction of ${amount.toFixed(2)}`;
      
      await db.query(sql, [
        customerId, 
        companyId, 
        'discount_applied', 
        amount, 
        discountAmount, 
        description
      ]);

      logger.info('Transaction recorded', { customerId, companyId, amount, discountAmount });
    } catch (error) {
      logger.error('Error recording transaction:', error);
      throw error;
    }
  }

  static async publishDiscountApplied(
    customer: Customer,
    companyId: number,
    transactionAmount: number,
    discountAmount: number
  ): Promise<void> {
    try {
      const kafkaService = getKafkaService();
      
      await kafkaService.publishMessage(KAFKA_TOPICS.DISCOUNT_APPLIED, {
        type: 'discount_applied',
        data: {
          customer_id: customer.id,
          company_id: companyId,
          customer_email: customer.email,
          customer_name: `${customer.first_name} ${customer.last_name}`,
          transaction_amount: transactionAmount,
          discount_amount: discountAmount,
          discount_percentage: customer.discount_percentage,
          final_amount: transactionAmount - discountAmount
        },
        timestamp: new Date().toISOString(),
        correlationId: `validation-${customer.id}-${Date.now()}`
      });

      logger.info('Discount applied message published', {
        customerId: customer.id,
        companyId,
        discountAmount
      });
    } catch (error) {
      logger.error('Error publishing discount applied message:', error);
      // Don't throw error here as it's not critical for the validation process
    }
  }

  static async getValidationHistory(customerId: number, companyId: number): Promise<any[]> {
    try {
      const sql = `
        SELECT * FROM membership_transactions 
        WHERE customer_id = ? AND company_id = ? 
        ORDER BY transaction_date DESC 
        LIMIT 50
      `;
      const result = await db.query(sql, [customerId, companyId]);
      return result;
    } catch (error) {
      logger.error('Error getting validation history:', error);
      throw error;
    }
  }

  static async getCustomerValidationStatus(customerId: number, companyId: number): Promise<any> {
    try {
      const sql = `
        SELECT c.*, 
               COUNT(mt.id) as total_transactions,
               SUM(mt.discount_amount) as total_discounts
        FROM customers c
        LEFT JOIN membership_transactions mt ON c.id = mt.customer_id
        WHERE c.id = ? AND c.company_id = ?
        GROUP BY c.id
      `;
      
      const result = await db.query(sql, [customerId, companyId]);
      
      if (result.length === 0) {
        return null;
      }

      const customer = result[0];
      return {
        customer: {
          id: customer.id,
          email: customer.email,
          first_name: customer.first_name,
          last_name: customer.last_name,
          membership_status: customer.membership_status,
          discount_percentage: customer.discount_percentage,
          membership_end_date: customer.membership_end_date
        },
        stats: {
          total_transactions: parseInt(customer.total_transactions) || 0,
          total_discounts: parseFloat(customer.total_discounts) || 0
        }
      };
    } catch (error) {
      logger.error('Error getting customer validation status:', error);
      throw error;
    }
  }
} 