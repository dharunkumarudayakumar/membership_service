import jwt from 'jsonwebtoken';
import { CompanyModel, LoginRequest, CreateCompanyRequest, CompanyResponse } from '../models/Company';
import { logger } from '../../shared/src/utils/logger';

export interface TokenPayload {
  id: number;
  email: string;
  companyId: number;
  role: string;
}

export interface AuthResponse {
  company: CompanyResponse;
  token: string;
  refreshToken: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export class AuthService {
  private static readonly JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key';
  private static readonly JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';
  private static readonly REFRESH_TOKEN_EXPIRES_IN = '7d';

  static generateToken(payload: TokenPayload): string {
    return jwt.sign(payload, this.JWT_SECRET, {
      expiresIn: this.JWT_EXPIRES_IN
    });
  }

  static generateRefreshToken(payload: TokenPayload): string {
    return jwt.sign(payload, this.JWT_SECRET, {
      expiresIn: this.REFRESH_TOKEN_EXPIRES_IN
    });
  }

  static verifyToken(token: string): TokenPayload | null {
    try {
      const decoded = jwt.verify(token, this.JWT_SECRET) as TokenPayload;
      return decoded;
    } catch (error) {
      logger.warn('Token verification failed:', error);
      return null;
    }
  }

  static async login(loginData: LoginRequest): Promise<AuthResponse> {
    try {
      // Authenticate company
      const company = await CompanyModel.authenticate(loginData);
      if (!company) {
        throw new Error('Invalid email or password');
      }

      // Generate tokens
      const tokenPayload: TokenPayload = {
        id: company.id,
        email: company.email,
        companyId: company.id,
        role: 'company' // Default role for companies
      };

      const token = this.generateToken(tokenPayload);
      const refreshToken = this.generateRefreshToken(tokenPayload);

      logger.info('Login successful', { companyId: company.id, email: company.email });

      return {
        company,
        token,
        refreshToken
      };
    } catch (error) {
      logger.error('Login failed:', error);
      throw error;
    }
  }

  static async register(registerData: CreateCompanyRequest): Promise<AuthResponse> {
    try {
      // Create company
      const company = await CompanyModel.create(registerData);

      // Generate tokens
      const tokenPayload: TokenPayload = {
        id: company.id,
        email: company.email,
        companyId: company.id,
        role: 'company'
      };

      const token = this.generateToken(tokenPayload);
      const refreshToken = this.generateRefreshToken(tokenPayload);

      logger.info('Registration successful', { companyId: company.id, email: company.email });

      return {
        company,
        token,
        refreshToken
      };
    } catch (error) {
      logger.error('Registration failed:', error);
      throw error;
    }
  }

  static async refreshToken(refreshTokenData: RefreshTokenRequest): Promise<{ token: string; refreshToken: string }> {
    try {
      // Verify refresh token
      const decoded = this.verifyToken(refreshTokenData.refreshToken);
      if (!decoded) {
        throw new Error('Invalid refresh token');
      }

      // Check if company still exists
      const company = await CompanyModel.findById(decoded.companyId);
      if (!company) {
        throw new Error('Company not found');
      }

      // Generate new tokens
      const tokenPayload: TokenPayload = {
        id: decoded.id,
        email: decoded.email,
        companyId: decoded.companyId,
        role: decoded.role
      };

      const newToken = this.generateToken(tokenPayload);
      const newRefreshToken = this.generateRefreshToken(tokenPayload);

      logger.info('Token refreshed successfully', { companyId: decoded.companyId });

      return {
        token: newToken,
        refreshToken: newRefreshToken
      };
    } catch (error) {
      logger.error('Token refresh failed:', error);
      throw error;
    }
  }

  static async changePassword(companyId: number, currentPassword: string, newPassword: string): Promise<boolean> {
    try {
      // Get company with password hash
      const company = await CompanyModel.findByEmail('');
      if (!company) {
        throw new Error('Company not found');
      }

      // Verify current password
      const bcrypt = require('bcryptjs');
      const isCurrentPasswordValid = await bcrypt.compare(currentPassword, company.password_hash);
      if (!isCurrentPasswordValid) {
        throw new Error('Current password is incorrect');
      }

      // Update password
      await CompanyModel.updatePassword(companyId, newPassword);

      logger.info('Password changed successfully', { companyId });

      return true;
    } catch (error) {
      logger.error('Password change failed:', error);
      throw error;
    }
  }

  static async getProfile(companyId: number): Promise<CompanyResponse | null> {
    try {
      const company = await CompanyModel.findById(companyId);
      if (!company) {
        return null;
      }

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
      logger.error('Get profile failed:', error);
      throw error;
    }
  }

  static async updateProfile(companyId: number, updateData: Partial<CompanyResponse>): Promise<CompanyResponse | null> {
    try {
      const updatedCompany = await CompanyModel.updateProfile(companyId, updateData);
      return updatedCompany;
    } catch (error) {
      logger.error('Update profile failed:', error);
      throw error;
    }
  }
} 