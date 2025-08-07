import { Router } from 'express';
import { body, param } from 'express-validator';
import { ValidationService } from '../services/validationService';
import { authenticateToken, requireRole, AuthenticatedRequest } from '../../shared/src/middleware/auth';
import { validateRequest } from '../middleware/validation';
import { logger } from '../../shared/src/utils/logger';

const router = Router();

// Validation schemas
const validateMembershipValidation = [
  body('customerEmail').isEmail().normalizeEmail().withMessage('Valid customer email is required'),
  body('companyId').isInt({ min: 1 }).withMessage('Valid company ID is required'),
  body('transactionAmount').optional().isFloat({ min: 0 }).withMessage('Transaction amount must be a positive number')
];

const getValidationStatusValidation = [
  param('customerId').isInt({ min: 1 }).withMessage('Valid customer ID is required'),
  param('companyId').isInt({ min: 1 }).withMessage('Valid company ID is required')
];

// Validate membership for discount
router.post('/',
  authenticateToken,
  requireRole(['admin', 'manager', 'employee']),
  validateMembershipValidation,
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { customerEmail, companyId, transactionAmount = 0 } = req.body;

      // Check if user has access to this company
      if (companyId !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this company'
        });
      }

      const validationResult = await ValidationService.validateMembership({
        customerEmail,
        companyId,
        transactionAmount
      });

      res.json({
        success: true,
        data: validationResult
      });
    } catch (error) {
      logger.error('Error validating membership:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to validate membership'
      });
    }
  }
);

// Get validation status for a customer
router.get('/:customerId/:companyId',
  authenticateToken,
  requireRole(['admin', 'manager', 'employee']),
  getValidationStatusValidation,
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const customerId = parseInt(req.params.customerId);
      const companyId = parseInt(req.params.companyId);

      // Check if user has access to this company
      if (companyId !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this company'
        });
      }

      const validationStatus = await ValidationService.getCustomerValidationStatus(customerId, companyId);

      if (!validationStatus) {
        return res.status(404).json({
          success: false,
          error: 'Customer not found'
        });
      }

      res.json({
        success: true,
        data: validationStatus
      });
    } catch (error) {
      logger.error('Error getting validation status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get validation status'
      });
    }
  }
);

// Get validation history for a customer
router.get('/:customerId/:companyId/history',
  authenticateToken,
  requireRole(['admin', 'manager']),
  getValidationStatusValidation,
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const customerId = parseInt(req.params.customerId);
      const companyId = parseInt(req.params.companyId);

      // Check if user has access to this company
      if (companyId !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this company'
        });
      }

      const history = await ValidationService.getValidationHistory(customerId, companyId);

      res.json({
        success: true,
        data: {
          customerId,
          companyId,
          transactions: history
        }
      });
    } catch (error) {
      logger.error('Error getting validation history:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get validation history'
      });
    }
  }
);

// Quick validation endpoint (for point-of-sale systems)
router.post('/quick',
  authenticateToken,
  requireRole(['admin', 'manager', 'employee']),
  [
    body('customerEmail').isEmail().normalizeEmail().withMessage('Valid customer email is required'),
    body('companyId').isInt({ min: 1 }).withMessage('Valid company ID is required')
  ],
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { customerEmail, companyId } = req.body;

      // Check if user has access to this company
      if (companyId !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this company'
        });
      }

      const validationResult = await ValidationService.validateMembership({
        customerEmail,
        companyId
      });

      // Return simplified response for quick validation
      res.json({
        success: true,
        data: {
          isValid: validationResult.isValid,
          discountPercentage: validationResult.customer?.discount_percentage || 0,
          message: validationResult.message
        }
      });
    } catch (error) {
      logger.error('Error in quick validation:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to validate membership'
      });
    }
  }
);

// Batch validation endpoint
router.post('/batch',
  authenticateToken,
  requireRole(['admin', 'manager']),
  [
    body('validations').isArray({ min: 1, max: 100 }).withMessage('Validations array is required (1-100 items)'),
    body('validations.*.customerEmail').isEmail().normalizeEmail().withMessage('Valid customer email is required'),
    body('validations.*.companyId').isInt({ min: 1 }).withMessage('Valid company ID is required'),
    body('validations.*.transactionAmount').optional().isFloat({ min: 0 }).withMessage('Transaction amount must be a positive number')
  ],
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { validations } = req.body;

      // Check if all validations are for the same company
      const companyIds = [...new Set(validations.map((v: any) => v.companyId))];
      if (companyIds.length > 1) {
        return res.status(400).json({
          success: false,
          error: 'All validations must be for the same company'
        });
      }

      const companyId = companyIds[0];

      // Check if user has access to this company
      if (companyId !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this company'
        });
      }

      // Process validations in parallel
      const results = await Promise.all(
        validations.map(async (validation: any) => {
          try {
            const result = await ValidationService.validateMembership(validation);
            return {
              customerEmail: validation.customerEmail,
              ...result
            };
          } catch (error) {
            logger.error('Error in batch validation for customer:', validation.customerEmail, error);
            return {
              customerEmail: validation.customerEmail,
              isValid: false,
              message: 'Validation failed'
            };
          }
        })
      );

      res.json({
        success: true,
        data: {
          companyId,
          results
        }
      });
    } catch (error) {
      logger.error('Error in batch validation:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to process batch validation'
      });
    }
  }
);

export default router; 