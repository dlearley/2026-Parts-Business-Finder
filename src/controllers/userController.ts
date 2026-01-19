import { Request, Response } from 'express';
import { logger } from '@/observability/logging/logger';
import { startSpanFromRequest } from '@/observability/tracing/tracer';
import { NotFoundError, ValidationError } from '@/middleware';

// Mock database operations - in real implementation, these would use actual database
const mockDatabase = {
  users: new Map(),
  organizations: new Map(),
};

class UserController {
  async getUsers(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_users');
    
    try {
      const users = Array.from(mockDatabase.users.values()).filter(user => 
        user.organizationId === req.context.organizationId
      );

      // Remove password hashes from response
      const safeUsers = users.map(user => {
        const { passwordHash, ...safeUser } = user;
        return safeUser;
      });

      span.setTag('users.count', users.length);
      span.finish();

      logger.info('Retrieved users', {
        requestId: req.context.requestId,
        organizationId: req.context.organizationId,
        count: users.length,
      });

      res.json({
        users: safeUsers,
        count: users.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async getUser(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_user');
    
    try {
      const { id } = req.params;
      
      if (!id) {
        throw new ValidationError('User ID is required');
      }

      const user = mockDatabase.users.get(id);
      
      if (!user || user.organizationId !== req.context.organizationId) {
        throw new NotFoundError('User not found');
      }

      // Remove password hash from response
      const { passwordHash, ...safeUser } = user;

      span.setTag('user.id', id);
      span.finish();

      res.json({
        user: safeUser,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async createUser(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'create_user');
    
    try {
      const {
        email,
        firstName,
        lastName,
        role = 'user',
        password,
      } = req.body;

      if (!email || !firstName || !lastName || !password) {
        throw new ValidationError('Email, first name, last name, and password are required');
      }

      // Check if email already exists
      const existingUser = Array.from(mockDatabase.users.values()).find(user => 
        user.email === email && user.organizationId === req.context.organizationId
      );

      if (existingUser) {
        throw new ValidationError('User with this email already exists');
      }

      const validRoles = ['admin', 'user', 'viewer'];
      if (!validRoles.includes(role)) {
        throw new ValidationError(`Role must be one of: ${validRoles.join(', ')}`);
      }

      const id = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // In a real implementation, you would hash the password
      const passwordHash = `hashed_${password}`;

      const user = {
        id,
        email,
        firstName,
        lastName,
        passwordHash,
        role,
        organizationId: req.context.organizationId,
        isActive: true,
        lastLogin: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      mockDatabase.users.set(id, user);

      // Remove password hash from response
      const { passwordHash: _, ...safeUser } = user;

      span.setTag('user.id', id);
      span.setTag('user.role', role);
      span.finish();

      logger.info('User created', {
        requestId: req.context.requestId,
        userId: id,
        organizationId: req.context.organizationId,
        email,
        role,
        userId: req.context.userId,
      });

      res.status(201).json({
        user: safeUser,
        message: 'User created successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async updateUser(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'update_user');
    
    try {
      const { id } = req.params;
      const updates = req.body;

      if (!id) {
        throw new ValidationError('User ID is required');
      }

      const user = mockDatabase.users.get(id);
      
      if (!user || user.organizationId !== req.context.organizationId) {
        throw new NotFoundError('User not found');
      }

      // Check if email is being updated and if it already exists
      if (updates.email && updates.email !== user.email) {
        const existingUser = Array.from(mockDatabase.users.values()).find(u => 
          u.email === updates.email && 
          u.organizationId === req.context.organizationId &&
          u.id !== id
        );

        if (existingUser) {
          throw new ValidationError('User with this email already exists');
        }
      }

      // Validate role if being updated
      if (updates.role) {
        const validRoles = ['admin', 'user', 'viewer'];
        if (!validRoles.includes(updates.role)) {
          throw new ValidationError(`Role must be one of: ${validRoles.join(', ')}`);
        }
      }

      const updatedUser = {
        ...user,
        ...updates,
        updatedAt: new Date().toISOString(),
      };

      mockDatabase.users.set(id, updatedUser);

      // Remove password hash from response
      const { passwordHash, ...safeUser } = updatedUser;

      span.setTag('user.id', id);
      span.setTag('user.role', updatedUser.role);
      span.finish();

      logger.info('User updated', {
        requestId: req.context.requestId,
        userId: id,
        organizationId: req.context.organizationId,
        updatedFields: Object.keys(updates),
        userId: req.context.userId,
      });

      res.json({
        user: safeUser,
        message: 'User updated successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async deleteUser(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'delete_user');
    
    try {
      const { id } = req.params;

      if (!id) {
        throw new ValidationError('User ID is required');
      }

      const user = mockDatabase.users.get(id);
      
      if (!user || user.organizationId !== req.context.organizationId) {
        throw new NotFoundError('User not found');
      }

      // In a real implementation, you might want to soft delete or check for dependencies
      mockDatabase.users.delete(id);

      span.setTag('user.id', id);
      span.finish();

      logger.info('User deleted', {
        requestId: req.context.requestId,
        userId: id,
        organizationId: req.context.organizationId,
        userId: req.context.userId,
      });

      res.json({
        message: 'User deleted successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async getUsersByRole(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_users_by_role');
    
    try {
      const { role } = req.params;

      if (!role) {
        throw new ValidationError('Role is required');
      }

      const users = Array.from(mockDatabase.users.values()).filter(user => 
        user.organizationId === req.context.organizationId && user.role === role
      );

      // Remove password hashes from response
      const safeUsers = users.map(user => {
        const { passwordHash, ...safeUser } = user;
        return safeUser;
      });

      span.setTag('role', role);
      span.setTag('users.count', users.length);
      span.finish();

      res.json({
        users: safeUsers,
        count: users.length,
        role,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }

  async getUserStats(req: Request, res: Response): Promise<void> {
    const span = startSpanFromRequest(req, 'get_user_stats');
    
    try {
      const users = Array.from(mockDatabase.users.values()).filter(user => 
        user.organizationId === req.context.organizationId
      );

      const stats = {
        total: users.length,
        active: users.filter(user => user.isActive).length,
        inactive: users.filter(user => !user.isActive).length,
        byRole: users.reduce((acc, user) => {
          acc[user.role] = (acc[user.role] || 0) + 1;
          return acc;
        }, {} as Record<string, number>),
        recentLogins: users.filter(user => user.lastLogin).length,
      };

      span.setTag('users.total', users.length);
      span.setTag('users.active', stats.active);
      span.finish();

      res.json({
        stats,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      span.setTag('error', true);
      span.log({ error: error.message });
      throw error;
    }
  }
}

export default new UserController();