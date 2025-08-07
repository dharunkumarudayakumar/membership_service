import { db } from '../../shared/src/database/connection';
import { logger } from '../../shared/src/utils/logger';
import { getKafkaService, KAFKA_TOPICS } from '../../shared/src/utils/kafka';

export interface Customer {
  id?: number;
  company_id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  membership_status: 'active' | 'inactive' | 'expired';
  membership_start_date?: Date;
  membership_end_date?: Date;
  discount_percentage: number;
  created_at?: Date;
  updated_at?: Date;
}

export interface CreateCustomerRequest {
  company_id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  membership_start_date?: Date;
  membership_end_date?: Date;
  discount_percentage?: number;
}

export interface UpdateCustomerRequest {
  email?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  membership_status?: 'active' | 'inactive' | 'expired';
  membership_start_date?: Date;
  membership_end_date?: Date;
  discount_percentage?: number;
}

export class CustomerModel {
  static async create(customerData: CreateCustomerRequest): Promise<Customer> {
    try {
      const {
        company_id,
        email,
        first_name,
        last_name,
        phone,
        membership_start_date,
        membership_end_date,
        discount_percentage = 0
      } = customerData;

      // Check if customer already exists for this company
      const existingCustomer = await this.findByEmailAndCompany(email, company_id);
      if (existingCustomer) {
        throw new Error('Customer already exists for this company');
      }

      const sql = `
        INSERT INTO customers (
          company_id, email, first_name, last_name, phone,
          membership_status, membership_start_date, membership_end_date, discount_percentage
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const params = [
        company_id,
        email,
        first_name,
        last_name,
        phone,
        'active',
        membership_start_date,
        membership_end_date,
        discount_percentage
      ];

      const result = await db.query(sql, params);
      const customerId = (result as any)[0].insertId;

      // Get the created customer
      const customer = await this.findById(customerId);
      if (!customer) {
        throw new Error('Failed to create customer');
      }

      // Publish Kafka message for membership creation
      const kafkaService = getKafkaService();
      await kafkaService.publishMessage(KAFKA_TOPICS.MEMBERSHIP_CREATED, {
        type: 'membership_created',
        data: {
          customer_id: customer.id,
          company_id: customer.company_id,
          email: customer.email,
          membership_status: customer.membership_status,
          discount_percentage: customer.discount_percentage
        },
        timestamp: new Date().toISOString(),
        correlationId: `customer-${customer.id}`
      });

      logger.info('Customer created successfully', { customerId: customer.id, email });
      return customer;
    } catch (error) {
      logger.error('Error creating customer:', error);
      throw error;
    }
  }

  static async findById(id: number): Promise<Customer | null> {
    try {
      const sql = 'SELECT * FROM customers WHERE id = ?';
      const result = await db.query<Customer>(sql, [id]);
      return result.length > 0 ? result[0] : null;
    } catch (error) {
      logger.error('Error finding customer by ID:', error);
      throw error;
    }
  }

  static async findByEmailAndCompany(email: string, companyId: number): Promise<Customer | null> {
    try {
      const sql = 'SELECT * FROM customers WHERE email = ? AND company_id = ?';
      const result = await db.query<Customer>(sql, [email, companyId]);
      return result.length > 0 ? result[0] : null;
    } catch (error) {
      logger.error('Error finding customer by email and company:', error);
      throw error;
    }
  }

  static async findByCompany(companyId: number): Promise<Customer[]> {
    try {
      const sql = 'SELECT * FROM customers WHERE company_id = ? ORDER BY created_at DESC';
      const result = await db.query<Customer>(sql, [companyId]);
      return result;
    } catch (error) {
      logger.error('Error finding customers by company:', error);
      throw error;
    }
  }

  static async update(id: number, updateData: UpdateCustomerRequest): Promise<Customer | null> {
    try {
      const customer = await this.findById(id);
      if (!customer) {
        return null;
      }

      const updateFields: string[] = [];
      const params: any[] = [];

      Object.entries(updateData).forEach(([key, value]) => {
        if (value !== undefined) {
          updateFields.push(`${key} = ?`);
          params.push(value);
        }
      });

      if (updateFields.length === 0) {
        return customer;
      }

      updateFields.push('updated_at = CURRENT_TIMESTAMP');
      params.push(id);

      const sql = `UPDATE customers SET ${updateFields.join(', ')} WHERE id = ?`;
      await db.query(sql, params);

      // Get updated customer
      const updatedCustomer = await this.findById(id);
      if (!updatedCustomer) {
        throw new Error('Failed to update customer');
      }

      // Publish Kafka message for customer update
      const kafkaService = getKafkaService();
      await kafkaService.publishMessage('customer-updated', {
        type: 'customer_updated',
        data: {
          customer_id: updatedCustomer.id,
          company_id: updatedCustomer.company_id,
          email: updatedCustomer.email,
          membership_status: updatedCustomer.membership_status,
          discount_percentage: updatedCustomer.discount_percentage
        },
        timestamp: new Date().toISOString(),
        correlationId: `customer-${updatedCustomer.id}`
      });

      logger.info('Customer updated successfully', { customerId: id });
      return updatedCustomer;
    } catch (error) {
      logger.error('Error updating customer:', error);
      throw error;
    }
  }

  static async delete(id: number): Promise<boolean> {
    try {
      const customer = await this.findById(id);
      if (!customer) {
        return false;
      }

      const sql = 'DELETE FROM customers WHERE id = ?';
      await db.query(sql, [id]);

      logger.info('Customer deleted successfully', { customerId: id });
      return true;
    } catch (error) {
      logger.error('Error deleting customer:', error);
      throw error;
    }
  }

  static async updateMembershipStatus(): Promise<void> {
    try {
      const sql = `
        UPDATE customers 
        SET membership_status = 'expired', updated_at = CURRENT_TIMESTAMP 
        WHERE membership_end_date < CURDATE() AND membership_status = 'active'
      `;
      
      const result = await db.query(sql);
      const affectedRows = (result as any)[0].affectedRows;
      
      if (affectedRows > 0) {
        logger.info('Membership status updated for expired memberships', { affectedRows });
      }
    } catch (error) {
      logger.error('Error updating membership status:', error);
      throw error;
    }
  }

  static async searchByEmail(email: string, companyId: number): Promise<Customer[]> {
    try {
      const sql = `
        SELECT * FROM customers 
        WHERE company_id = ? AND email LIKE ? 
        ORDER BY created_at DESC
      `;
      const result = await db.query<Customer>(sql, [companyId, `%${email}%`]);
      return result;
    } catch (error) {
      logger.error('Error searching customers by email:', error);
      throw error;
    }
  }
} 