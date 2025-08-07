import { Router } from 'express';
import { param, query } from 'express-validator';
import { authenticateToken, requireRole, AuthenticatedRequest } from '../../shared/src/middleware/auth';
import { validateRequest } from '../middleware/validation';
import { CompanyService } from '../services/companyService';
import { logger } from '../../shared/src/utils/logger';

const router = Router();

// Get customers for a company
router.get('/:companyId/customers',
  authenticateToken,
  requireRole(['admin', 'manager', 'employee']),
  [
    param('companyId').isInt({ min: 1 }).withMessage('Valid company ID is required'),
    query('status').optional().isIn(['active', 'inactive', 'expired']).withMessage('Valid status is required'),
    query('email').optional().isEmail().withMessage('Valid email for search is required'),
    query('page').optional().isInt({ min: 1 }).withMessage('Valid page number is required'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Valid limit is required (1-100)')
  ],
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const companyId = parseInt(req.params.companyId);
      const { status, email, page = 1, limit = 20 } = req.query;

      // Check if user has access to this company
      if (companyId !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this company'
        });
      }

      const customers = await CompanyService.getCustomersByCompany(companyId, {
        status: status as string,
        email: email as string,
        page: parseInt(page as string),
        limit: parseInt(limit as string)
      });

      res.json({
        success: true,
        data: customers
      });
    } catch (error) {
      logger.error('Error getting customers by company:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get customers'
      });
    }
  }
);

// Get company details
router.get('/:companyId',
  authenticateToken,
  requireRole(['admin', 'manager', 'employee']),
  [param('companyId').isInt({ min: 1 }).withMessage('Valid company ID is required')],
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const companyId = parseInt(req.params.companyId);

      // Check if user has access to this company
      if (companyId !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this company'
        });
      }

      const company = await CompanyService.getCompanyById(companyId);
      if (!company) {
        return res.status(404).json({
          success: false,
          error: 'Company not found'
        });
      }

      res.json({
        success: true,
        data: company
      });
    } catch (error) {
      logger.error('Error getting company details:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get company details'
      });
    }
  }
);

// Get company statistics
router.get('/:companyId/stats',
  authenticateToken,
  requireRole(['admin', 'manager']),
  [param('companyId').isInt({ min: 1 }).withMessage('Valid company ID is required')],
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const companyId = parseInt(req.params.companyId);

      // Check if user has access to this company
      if (companyId !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this company'
        });
      }

      const stats = await CompanyService.getCompanyStats(companyId);

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      logger.error('Error getting company stats:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get company statistics'
      });
    }
  }
);

// Search customers by email
router.get('/:companyId/customers/search',
  authenticateToken,
  requireRole(['admin', 'manager', 'employee']),
  [
    param('companyId').isInt({ min: 1 }).withMessage('Valid company ID is required'),
    query('email').isEmail().withMessage('Valid email is required')
  ],
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const companyId = parseInt(req.params.companyId);
      const { email } = req.query;

      // Check if user has access to this company
      if (companyId !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this company'
        });
      }

      const customers = await CompanyService.searchCustomersByEmail(companyId, email as string);

      res.json({
        success: true,
        data: customers
      });
    } catch (error) {
      logger.error('Error searching customers:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to search customers'
      });
    }
  }
);

export default router; 