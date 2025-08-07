import { Router } from 'express';
import { param, query } from 'express-validator';
import { NotificationService } from '../services/notificationService';
import { authenticateToken, requireRole, AuthenticatedRequest } from '../../shared/src/middleware/auth';
import { validateRequest } from '../middleware/validation';
import { logger } from '../../shared/src/utils/logger';

const router = Router();

// Get notification history for a customer
router.get('/history/:customerId/:companyId',
  authenticateToken,
  requireRole(['admin', 'manager']),
  [
    param('customerId').isInt({ min: 1 }).withMessage('Valid customer ID is required'),
    param('companyId').isInt({ min: 1 }).withMessage('Valid company ID is required')
  ],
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

      const history = await NotificationService.getNotificationHistory(customerId, companyId);

      res.json({
        success: true,
        data: {
          customerId,
          companyId,
          notifications: history
        }
      });
    } catch (error) {
      logger.error('Error getting notification history:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get notification history'
      });
    }
  }
);

// Get notification statistics for a company
router.get('/stats/:companyId',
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

      const stats = await NotificationService.getNotificationStats(companyId);

      res.json({
        success: true,
        data: {
          companyId,
          stats
        }
      });
    } catch (error) {
      logger.error('Error getting notification stats:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get notification statistics'
      });
    }
  }
);

// Resend failed notifications
router.post('/resend-failed',
  authenticateToken,
  requireRole(['admin']),
  async (req: AuthenticatedRequest, res) => {
    try {
      await NotificationService.resendFailedNotifications();

      res.json({
        success: true,
        message: 'Failed notifications retry process initiated'
      });
    } catch (error) {
      logger.error('Error resending failed notifications:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to resend failed notifications'
      });
    }
  }
);

// Send test notification
router.post('/test',
  authenticateToken,
  requireRole(['admin', 'manager']),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { email, companyId } = req.body;

      if (!email || !companyId) {
        return res.status(400).json({
          success: false,
          error: 'Email and company ID are required'
        });
      }

      // Check if user has access to this company
      if (companyId !== req.user?.companyId && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this company'
        });
      }

      // Send a test notification
      await NotificationService.sendEmail(
        email,
        'Test Notification',
        'This is a test notification from the membership system.',
        'welcome',
        0, // dummy customer ID for test
        companyId
      );

      res.json({
        success: true,
        message: 'Test notification sent successfully'
      });
    } catch (error) {
      logger.error('Error sending test notification:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to send test notification'
      });
    }
  }
);

// Get notification status
router.get('/status',
  authenticateToken,
  requireRole(['admin', 'manager']),
  async (req: AuthenticatedRequest, res) => {
    try {
      res.json({
        success: true,
        data: {
          service: 'notification-service',
          status: 'healthy',
          timestamp: new Date().toISOString(),
          features: [
            'Email notifications',
            'Kafka message processing',
            'Notification history tracking',
            'Failed notification retry'
          ]
        }
      });
    } catch (error) {
      logger.error('Error getting notification status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get notification status'
      });
    }
  }
);

export default router; 