import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { logger } from '../utils/logger';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    email: string;
    companyId?: number;
    role: string;
  };
}

export const authenticateToken = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    logger.warn('Authentication failed: No token provided', { 
      ip: req.ip, 
      userAgent: req.get('User-Agent') 
    });
    res.status(401).json({ error: 'Access token required' });
    return;
  }

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      logger.error('JWT_SECRET not configured');
      res.status(500).json({ error: 'Server configuration error' });
      return;
    }

    const decoded = jwt.verify(token, secret) as any;
    req.user = {
      id: decoded.id,
      email: decoded.email,
      companyId: decoded.companyId,
      role: decoded.role
    };
    
    logger.info('Authentication successful', { 
      userId: decoded.id, 
      email: decoded.email 
    });
    next();
  } catch (error) {
    logger.warn('Authentication failed: Invalid token', { 
      error: error instanceof Error ? error.message : 'Unknown error',
      ip: req.ip 
    });
    res.status(403).json({ error: 'Invalid or expired token' });
  }
};

export const requireRole = (roles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    if (!roles.includes(req.user.role)) {
      logger.warn('Authorization failed: Insufficient permissions', {
        userId: req.user.id,
        requiredRoles: roles,
        userRole: req.user.role
      });
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }

    next();
  };
};

export const requireCompanyAccess = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const companyId = parseInt(req.params.companyId || req.body.companyId);
  
  if (!companyId) {
    res.status(400).json({ error: 'Company ID required' });
    return;
  }

  if (req.user.companyId !== companyId && req.user.role !== 'admin') {
    logger.warn('Company access denied', {
      userId: req.user.id,
      userCompanyId: req.user.companyId,
      requestedCompanyId: companyId
    });
    res.status(403).json({ error: 'Access denied to this company' });
    return;
  }

  next();
}; 