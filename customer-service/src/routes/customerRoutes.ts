import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { CustomerModel, CreateCustomerRequest, UpdateCustomerRequest } from '../models/Customer';
import { authenticateToken, requireRole, AuthenticatedRequest } from '../../shared/src/middleware/auth';
import { validateRequest } from '../middleware/validation';
import { logger } from '../../shared/src/utils/logger';

const router = Router();

// Validation schemas
const createCustomerValidation = [
  body('company_id').isInt({ min: 1 }).withMessage('Valid company ID is required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('first_name').trim().isLength({ min: 1, max: 100 }).withMessage('First name is required (max 100 chars)'),
  body('last_name').trim().isLength({ min: 1, max: 100 }).withMessage('Last name is required (max 100 chars)'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number is required'),
  body('membership_start_date').optional().isISO8601().withMessage('Valid start date is required'),
  body('membership_end_date').optional().isISO8601().withMessage('Valid end date is required'),
  body('discount_percentage').optional().isFloat({ min: 0, max: 100 }).withMessage('Discount must be between 0 and 100'),
];

const updateCustomerValidation = [
  param('id').isInt({ min: 1 }).withMessage('Valid customer ID is required'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('first_name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('First name max 100 chars'),
  body('last_name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Last name max 100 chars'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number is required'),
  body('membership_status').optional().isIn(['active', 'inactive', 'expired']).withMessage('Valid status is required'),
  body('membership_start_date').optional().isISO8601().withMessage('Valid start date is required'),
  body('membership_end_date').optional().isISO8601().withMessage('Valid end date is required'),
  body('discount_percentage').optional().isFloat({ min: 0, max: 100 }).withMessage('Discount must be between 0 and 100'),
];

// Create customer
router.post('/', 
  authenticateToken,
  requireRole(['admin', 'manager']),
  createCustomerValidation,
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const customerData: CreateCustomerRequest = {
        ...req.body,
        company_id: req.user?.companyId || req.body.company_id
      };

      const customer = await CustomerModel.create(customerData);
      
      res.status(201).json({
        success: true,
        data: customer,
        message: 'Customer created successfully'
      });
    } catch (error) {
      logger.error('Error creating customer:', error);
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create customer'
      });
    }
  }
);

// Get customer by ID
router.get('/:id',
  authenticateToken,
  requireRole(['admin', 'manager', 'employee']),
  [param('id').isInt({ min: 1 }).withMessage('Valid customer ID is required')],
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const customerId = parseInt(req.params.id);
      const customer = await CustomerModel.findById(customerId);

      if (!customer) {
        return res.status(404).json({
          success: false,
          error: 'Customer not found'
        });
      }

      // Check if user has access to this customer's company
      if (customer.company_id !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this customer'
        });
      }

      res.json({
        success: true,
        data: customer
      });
    } catch (error) {
      logger.error('Error getting customer:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get customer'
      });
    }
  }
);

// Get customers by company
router.get('/company/:companyId',
  authenticateToken,
  requireRole(['admin', 'manager', 'employee']),
  [
    param('companyId').isInt({ min: 1 }).withMessage('Valid company ID is required'),
    query('email').optional().isEmail().withMessage('Valid email for search is required'),
    query('status').optional().isIn(['active', 'inactive', 'expired']).withMessage('Valid status is required'),
    query('page').optional().isInt({ min: 1 }).withMessage('Valid page number is required'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Valid limit is required (1-100)')
  ],
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const companyId = parseInt(req.params.companyId);
      const { email, status, page = 1, limit = 20 } = req.query;

      // Check if user has access to this company
      if (companyId !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this company'
        });
      }

      let customers;
      if (email) {
        customers = await CustomerModel.searchByEmail(email as string, companyId);
      } else {
        customers = await CustomerModel.findByCompany(companyId);
      }

      // Filter by status if provided
      if (status) {
        customers = customers.filter(c => c.membership_status === status);
      }

      // Pagination
      const offset = (parseInt(page as string) - 1) * parseInt(limit as string);
      const paginatedCustomers = customers.slice(offset, offset + parseInt(limit as string));

      res.json({
        success: true,
        data: {
          customers: paginatedCustomers,
          pagination: {
            page: parseInt(page as string),
            limit: parseInt(limit as string),
            total: customers.length,
            totalPages: Math.ceil(customers.length / parseInt(limit as string))
          }
        }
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

// Update customer
router.put('/:id',
  authenticateToken,
  requireRole(['admin', 'manager']),
  updateCustomerValidation,
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const customerId = parseInt(req.params.id);
      const customer = await CustomerModel.findById(customerId);

      if (!customer) {
        return res.status(404).json({
          success: false,
          error: 'Customer not found'
        });
      }

      // Check if user has access to this customer's company
      if (customer.company_id !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this customer'
        });
      }

      const updateData: UpdateCustomerRequest = req.body;
      const updatedCustomer = await CustomerModel.update(customerId, updateData);

      if (!updatedCustomer) {
        return res.status(404).json({
          success: false,
          error: 'Customer not found'
        });
      }

      res.json({
        success: true,
        data: updatedCustomer,
        message: 'Customer updated successfully'
      });
    } catch (error) {
      logger.error('Error updating customer:', error);
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update customer'
      });
    }
  }
);

// Delete customer
router.delete('/:id',
  authenticateToken,
  requireRole(['admin', 'manager']),
  [param('id').isInt({ min: 1 }).withMessage('Valid customer ID is required')],
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const customerId = parseInt(req.params.id);
      const customer = await CustomerModel.findById(customerId);

      if (!customer) {
        return res.status(404).json({
          success: false,
          error: 'Customer not found'
        });
      }

      // Check if user has access to this customer's company
      if (customer.company_id !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this customer'
        });
      }

      const deleted = await CustomerModel.delete(customerId);

      if (!deleted) {
        return res.status(404).json({
          success: false,
          error: 'Customer not found'
        });
      }

      res.json({
        success: true,
        message: 'Customer deleted successfully'
      });
    } catch (error) {
      logger.error('Error deleting customer:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete customer'
      });
    }
  }
);

// Search customers by email
router.get('/search/email',
  authenticateToken,
  requireRole(['admin', 'manager', 'employee']),
  [query('email').isEmail().withMessage('Valid email is required')],
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { email } = req.query;
      const companyId = req.user?.companyId;

      if (!companyId) {
        return res.status(400).json({
          success: false,
          error: 'Company ID is required'
        });
      }

      const customers = await CustomerModel.searchByEmail(email as string, companyId);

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