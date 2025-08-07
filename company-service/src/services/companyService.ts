import { db } from '../../shared/src/database/connection';
import { logger } from '../../shared/src/utils/logger';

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

export interface Company {
  id: number;
  name: string;
  email: string;
  business_type?: string;
  address?: string;
  phone?: string;
  created_at: Date;
  updated_at: Date;
}

export interface CustomerFilters {
  status?: string;
  email?: string;
  page: number;
  limit: number;
}

export interface CustomerListResponse {
  customers: Customer[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CompanyStats {
  totalCustomers: number;
  activeCustomers: number;
  inactiveCustomers: number;
  expiredCustomers: number;
  averageDiscount: number;
  recentCustomers: number; // Last 30 days
}

export class CompanyService {
  static async getCustomersByCompany(companyId: number, filters: CustomerFilters): Promise<CustomerListResponse> {
    try {
      let sql = 'SELECT * FROM customers WHERE company_id = ?';
      const params: any[] = [companyId];

      // Apply filters
      if (filters.status) {
        sql += ' AND membership_status = ?';
        params.push(filters.status);
      }

      if (filters.email) {
        sql += ' AND email LIKE ?';
        params.push(`%${filters.email}%`);
      }

      sql += ' ORDER BY created_at DESC';

      // Get total count
      const countSql = sql.replace('SELECT *', 'SELECT COUNT(*) as total');
      const countResult = await db.query(countSql, params);
      const total = (countResult as any)[0].total;

      // Apply pagination
      const offset = (filters.page - 1) * filters.limit;
      sql += ' LIMIT ? OFFSET ?';
      params.push(filters.limit, offset);

      const customers = await db.query<Customer>(sql, params);

      return {
        customers,
        pagination: {
          page: filters.page,
          limit: filters.limit,
          total,
          totalPages: Math.ceil(total / filters.limit)
        }
      };
    } catch (error) {
      logger.error('Error getting customers by company:', error);
      throw error;
    }
  }

  static async getCompanyById(companyId: number): Promise<Company | null> {
    try {
      const sql = `
        SELECT id, name, email, business_type, address, phone, created_at, updated_at 
        FROM companies 
        WHERE id = ?
      `;
      const result = await db.query<Company>(sql, [companyId]);
      return result.length > 0 ? result[0] : null;
    } catch (error) {
      logger.error('Error getting company by ID:', error);
      throw error;
    }
  }

  static async searchCustomersByEmail(companyId: number, email: string): Promise<Customer[]> {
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

  static async getCompanyStats(companyId: number): Promise<CompanyStats> {
    try {
      // Get total customers
      const totalSql = 'SELECT COUNT(*) as total FROM customers WHERE company_id = ?';
      const totalResult = await db.query(totalSql, [companyId]);
      const totalCustomers = (totalResult as any)[0].total;

      // Get customers by status
      const statusSql = `
        SELECT membership_status, COUNT(*) as count 
        FROM customers 
        WHERE company_id = ? 
        GROUP BY membership_status
      `;
      const statusResult = await db.query(statusSql, [companyId]);
      
      let activeCustomers = 0;
      let inactiveCustomers = 0;
      let expiredCustomers = 0;

      (statusResult as any[]).forEach(row => {
        switch (row.membership_status) {
          case 'active':
            activeCustomers = row.count;
            break;
          case 'inactive':
            inactiveCustomers = row.count;
            break;
          case 'expired':
            expiredCustomers = row.count;
            break;
        }
      });

      // Get average discount
      const avgDiscountSql = 'SELECT AVG(discount_percentage) as avg_discount FROM customers WHERE company_id = ?';
      const avgDiscountResult = await db.query(avgDiscountSql, [companyId]);
      const averageDiscount = parseFloat((avgDiscountResult as any)[0].avg_discount || '0');

      // Get recent customers (last 30 days)
      const recentSql = `
        SELECT COUNT(*) as recent 
        FROM customers 
        WHERE company_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
      `;
      const recentResult = await db.query(recentSql, [companyId]);
      const recentCustomers = (recentResult as any)[0].recent;

      return {
        totalCustomers,
        activeCustomers,
        inactiveCustomers,
        expiredCustomers,
        averageDiscount,
        recentCustomers
      };
    } catch (error) {
      logger.error('Error getting company stats:', error);
      throw error;
    }
  }

  static async getCustomerById(customerId: number, companyId: number): Promise<Customer | null> {
    try {
      const sql = 'SELECT * FROM customers WHERE id = ? AND company_id = ?';
      const result = await db.query<Customer>(sql, [customerId, companyId]);
      return result.length > 0 ? result[0] : null;
    } catch (error) {
      logger.error('Error getting customer by ID:', error);
      throw error;
    }
  }

  static async updateCustomerMembership(customerId: number, companyId: number, status: string): Promise<boolean> {
    try {
      const sql = `
        UPDATE customers 
        SET membership_status = ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ? AND company_id = ?
      `;
      const result = await db.query(sql, [status, customerId, companyId]);
      const affectedRows = (result as any)[0].affectedRows;
      
      if (affectedRows > 0) {
        logger.info('Customer membership status updated', { customerId, companyId, status });
        return true;
      }
      return false;
    } catch (error) {
      logger.error('Error updating customer membership:', error);
      throw error;
    }
  }

  static async getExpiringMemberships(companyId: number, days: number = 30): Promise<Customer[]> {
    try {
      const sql = `
        SELECT * FROM customers 
        WHERE company_id = ? 
        AND membership_status = 'active' 
        AND membership_end_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ? DAY)
        ORDER BY membership_end_date ASC
      `;
      const result = await db.query<Customer>(sql, [companyId, days]);
      return result;
    } catch (error) {
      logger.error('Error getting expiring memberships:', error);
      throw error;
    }
  }
} 