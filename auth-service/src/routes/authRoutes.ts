import { Router } from 'express';
import { body } from 'express-validator';
import { AuthService } from '../services/authService';
import { authenticateToken, AuthenticatedRequest } from '../../shared/src/middleware/auth';
import { validateRequest } from '../middleware/validation';
import { logger } from '../../shared/src/utils/logger';

const router = Router();

// Validation schemas
const loginValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters long')
];

const registerValidation = [
  body('name').trim().isLength({ min: 2, max: 255 }).withMessage('Name must be between 2 and 255 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters long'),
  body('business_type').optional().trim().isLength({ max: 100 }).withMessage('Business type max 100 characters'),
  body('address').optional().trim().isLength({ max: 500 }).withMessage('Address max 500 characters'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number is required')
];

const refreshTokenValidation = [
  body('refreshToken').notEmpty().withMessage('Refresh token is required')
];

const changePasswordValidation = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters long')
];

const updateProfileValidation = [
  body('name').optional().trim().isLength({ min: 2, max: 255 }).withMessage('Name must be between 2 and 255 characters'),
  body('business_type').optional().trim().isLength({ max: 100 }).withMessage('Business type max 100 characters'),
  body('address').optional().trim().isLength({ max: 500 }).withMessage('Address max 500 characters'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number is required')
];

// Login endpoint
router.post('/login',
  loginValidation,
  validateRequest,
  async (req, res) => {
    try {
      const { email, password } = req.body;
      const authResponse = await AuthService.login({ email, password });

      res.json({
        success: true,
        data: authResponse,
        message: 'Login successful'
      });
    } catch (error) {
      logger.error('Login error:', error);
      res.status(401).json({
        success: false,
        error: error instanceof Error ? error.message : 'Login failed'
      });
    }
  }
);

// Register endpoint
router.post('/register',
  registerValidation,
  validateRequest,
  async (req, res) => {
    try {
      const registerData = req.body;
      const authResponse = await AuthService.register(registerData);

      res.status(201).json({
        success: true,
        data: authResponse,
        message: 'Registration successful'
      });
    } catch (error) {
      logger.error('Registration error:', error);
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Registration failed'
      });
    }
  }
);

// Refresh token endpoint
router.post('/refresh',
  refreshTokenValidation,
  validateRequest,
  async (req, res) => {
    try {
      const { refreshToken } = req.body;
      const tokens = await AuthService.refreshToken({ refreshToken });

      res.json({
        success: true,
        data: tokens,
        message: 'Token refreshed successfully'
      });
    } catch (error) {
      logger.error('Token refresh error:', error);
      res.status(401).json({
        success: false,
        error: error instanceof Error ? error.message : 'Token refresh failed'
      });
    }
  }
);

// Get profile endpoint
router.get('/profile',
  authenticateToken,
  async (req: AuthenticatedRequest, res) => {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
      }

      const profile = await AuthService.getProfile(companyId);
      if (!profile) {
        return res.status(404).json({
          success: false,
          error: 'Profile not found'
        });
      }

      res.json({
        success: true,
        data: profile
      });
    } catch (error) {
      logger.error('Get profile error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get profile'
      });
    }
  }
);

// Update profile endpoint
router.put('/profile',
  authenticateToken,
  updateProfileValidation,
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
      }

      const updateData = req.body;
      const updatedProfile = await AuthService.updateProfile(companyId, updateData);

      if (!updatedProfile) {
        return res.status(404).json({
          success: false,
          error: 'Profile not found'
        });
      }

      res.json({
        success: true,
        data: updatedProfile,
        message: 'Profile updated successfully'
      });
    } catch (error) {
      logger.error('Update profile error:', error);
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update profile'
      });
    }
  }
);

// Change password endpoint
router.post('/change-password',
  authenticateToken,
  changePasswordValidation,
  validateRequest,
  async (req: AuthenticatedRequest, res) => {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
      }

      const { currentPassword, newPassword } = req.body;
      await AuthService.changePassword(companyId, currentPassword, newPassword);

      res.json({
        success: true,
        message: 'Password changed successfully'
      });
    } catch (error) {
      logger.error('Change password error:', error);
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to change password'
      });
    }
  }
);

// Logout endpoint (client-side token invalidation)
router.post('/logout',
  authenticateToken,
  async (req: AuthenticatedRequest, res) => {
    try {
      // In a production environment, you might want to blacklist the token
      // For now, we'll just return success and let the client handle token removal
      
      logger.info('User logged out', { 
        companyId: req.user?.companyId, 
        email: req.user?.email 
      });

      res.json({
        success: true,
        message: 'Logout successful'
      });
    } catch (error) {
      logger.error('Logout error:', error);
      res.status(500).json({
        success: false,
        error: 'Logout failed'
      });
    }
  }
);

// Verify token endpoint
router.get('/verify',
  authenticateToken,
  async (req: AuthenticatedRequest, res) => {
    try {
      res.json({
        success: true,
        data: {
          valid: true,
          user: {
            id: req.user?.id,
            email: req.user?.email,
            companyId: req.user?.companyId,
            role: req.user?.role
          }
        }
      });
    } catch (error) {
      logger.error('Token verification error:', error);
      res.status(401).json({
        success: false,
        error: 'Token verification failed'
      });
    }
  }
);

export default router; 