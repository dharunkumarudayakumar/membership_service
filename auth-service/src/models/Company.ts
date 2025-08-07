import { db } from '../../shared/src/database/connection';
import { logger } from '../../shared/src/utils/logger';
import bcrypt from 'bcryptjs';

export interface Company {
  id?: number;
  name: string;
  email: string;
  password_hash: string;
  business_type?: string;
  address?: string;
  phone?: string;
  created_at?: Date;
  updated_at?: Date;
}

export interface CreateCompanyRequest {
  name: string;
  email: string;
  password: string;
  business_type?: string;
  address?: string;
  phone?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface CompanyResponse {
  id: number;
  name: string;
  email: string;
  business_type?: string;
  address?: string;
  phone?: string;
  created_at?: Date;
}

export class CompanyModel {
  static async create(companyData: CreateCompanyRequest): Promise<CompanyResponse> {
    try {
      const { name, email, password, business_type, address, phone } = companyData;

      // Check if company already exists
      const existingCompany = await this.findByEmail(email);
      if (existingCompany) {
        throw new Error('Company with this email already exists');
      }

      // Hash password
      const saltRounds = 12;
      const passwordHash = await bcrypt.hash(password, saltRounds);

      const sql = `
        INSERT INTO companies (name, email, password_hash, business_type, address, phone)
        VALUES (?, ?, ?, ?, ?, ?)
      `;

      const params = [name, email, passwordHash, business_type, address, phone];
      const result = await db.query(sql, params);
      const companyId = (result as any)[0].insertId;

      // Get the created company (without password)
      const company = await this.findById(companyId);
      if (!company) {
        throw new Error('Failed to create company');
      }

      logger.info('Company created successfully', { companyId: company.id, email });
      
      return {
        id: company.id!,
        name: company.name,
        email: company.email,
        business_type: company.business_type,
        address: company.address,
        phone: company.phone,
        created_at: company.created_at
      };
    } catch (error) {
      logger.error('Error creating company:', error);
      throw error;
    }
  }

  static async findByEmail(email: string): Promise<Company | null> {
    try {
      const sql = 'SELECT * FROM companies WHERE email = ?';
      const result = await db.query<Company>(sql, [email]);
      return result.length > 0 ? result[0] : null;
    } catch (error) {
      logger.error('Error finding company by email:', error);
      throw error;
    }
  }

  static async findById(id: number): Promise<Company | null> {
    try {
      const sql = 'SELECT * FROM companies WHERE id = ?';
      const result = await db.query<Company>(sql, [id]);
      return result.length > 0 ? result[0] : null;
    } catch (error) {
      logger.error('Error finding company by ID:', error);
      throw error;
    }
  }

  static async authenticate(loginData: LoginRequest): Promise<CompanyResponse | null> {
    try {
      const { email, password } = loginData;

      // Find company by email
      const company = await this.findByEmail(email);
      if (!company) {
        return null;
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(password, company.password_hash);
      if (!isPasswordValid) {
        return null;
      }

      logger.info('Company authenticated successfully', { companyId: company.id, email });

      return {
        id: company.id!,
        name: company.name,
        email: company.email,
        business_type: company.business_type,
        address: company.address,
        phone: company.phone,
        created_at: company.created_at
      };
    } catch (error) {
      logger.error('Error authenticating company:', error);
      throw error;
    }
  }

  static async updatePassword(id: number, newPassword: string): Promise<boolean> {
    try {
      const saltRounds = 12;
      const passwordHash = await bcrypt.hash(newPassword, saltRounds);

      const sql = 'UPDATE companies SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?';
      await db.query(sql, [passwordHash, id]);

      logger.info('Company password updated successfully', { companyId: id });
      return true;
    } catch (error) {
      logger.error('Error updating company password:', error);
      throw error;
    }
  }

  static async updateProfile(id: number, updateData: Partial<Company>): Promise<CompanyResponse | null> {
    try {
      const company = await this.findById(id);
      if (!company) {
        return null;
      }

      const updateFields: string[] = [];
      const params: any[] = [];

      // Only allow updating certain fields
      const allowedFields = ['name', 'business_type', 'address', 'phone'];
      
      Object.entries(updateData).forEach(([key, value]) => {
        if (allowedFields.includes(key) && value !== undefined) {
          updateFields.push(`${key} = ?`);
          params.push(value);
        }
      });

      if (updateFields.length === 0) {
        return {
          id: company.id!,
          name: company.name,
          email: company.email,
          business_type: company.business_type,
          address: company.address,
          phone: company.phone,
          created_at: company.created_at
        };
      }

      updateFields.push('updated_at = CURRENT_TIMESTAMP');
      params.push(id);

      const sql = `UPDATE companies SET ${updateFields.join(', ')} WHERE id = ?`;
      await db.query(sql, params);

      // Get updated company
      const updatedCompany = await this.findById(id);
      if (!updatedCompany) {
        throw new Error('Failed to update company');
      }

      logger.info('Company profile updated successfully', { companyId: id });

      return {
        id: updatedCompany.id!,
        name: updatedCompany.name,
        email: updatedCompany.email,
        business_type: updatedCompany.business_type,
        address: updatedCompany.address,
        phone: updatedCompany.phone,
        created_at: updatedCompany.created_at
      };
    } catch (error) {
      logger.error('Error updating company profile:', error);
      throw error;
    }
  }

  static async getAll(): Promise<CompanyResponse[]> {
    try {
      const sql = 'SELECT id, name, email, business_type, address, phone, created_at FROM companies ORDER BY created_at DESC';
      const result = await db.query<CompanyResponse>(sql);
      return result;
    } catch (error) {
      logger.error('Error getting all companies:', error);
      throw error;
    }
  }
} 