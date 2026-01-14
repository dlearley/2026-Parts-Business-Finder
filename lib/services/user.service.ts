import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { User, UserCreateInput, UserUpdateInput, UserPasswordUpdate } from '@/types/auth/user.types';
import { AuditEventType } from '@/types/auth/permissions.types';
import { AuditService } from './audit.service';

const SALT_ROUNDS = 12;

export class UserService {
  private static users: Map<string, User> = new Map();
  private static emailIndex: Map<string, string> = new Map();

  static async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, SALT_ROUNDS);
  }

  static async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  static async createUser(data: UserCreateInput): Promise<User> {
    const existingUser = UserService.findByEmail(data.email);
    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    const passwordHash = await UserService.hashPassword(data.password);
    const userId = uuidv4();
    const emailVerificationToken = UserService.generateVerificationToken();

    const user: User = {
      id: userId,
      email: data.email.toLowerCase(),
      passwordHash,
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone,
      role: data.role || 'customer',
      isEmailVerified: false,
      isActive: true,
      emailVerificationToken,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    UserService.users.set(userId, user);
    UserService.emailIndex.set(user.email, userId);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.USER_REGISTRATION,
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      success: true,
      details: {
        email: user.email,
        role: user.role,
      },
    });

    return user;
  }

  static findById(userId: string): User | undefined {
    return UserService.users.get(userId);
  }

  static findByEmail(email: string): User | undefined {
    const userId = UserService.emailIndex.get(email.toLowerCase());
    return userId ? UserService.users.get(userId) : undefined;
  }

  static async verifyCredentials(email: string, password: string): Promise<User | null> {
    const user = UserService.findByEmail(email);
    if (!user) {
      return null;
    }

    if (!user.isActive) {
      throw new Error('User account is inactive');
    }

    const isValidPassword = await UserService.verifyPassword(password, user.passwordHash);
    if (!isValidPassword) {
      return null;
    }

    user.lastLoginAt = new Date();
    UserService.users.set(user.id, user);

    return user;
  }

  static async updateUser(userId: string, data: UserUpdateInput): Promise<User> {
    const user = UserService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    if (data.firstName !== undefined) user.firstName = data.firstName;
    if (data.lastName !== undefined) user.lastName = data.lastName;
    if (data.phone !== undefined) user.phone = data.phone;
    if (data.role !== undefined) user.role = data.role;
    if (data.isActive !== undefined) user.isActive = data.isActive;
    if (data.isEmailVerified !== undefined) user.isEmailVerified = data.isEmailVerified;

    user.updatedAt = new Date();
    UserService.users.set(userId, user);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.ADMIN_ACTION,
      userId,
      userEmail: user.email,
      userRole: user.role,
      success: true,
      details: {
        action: 'update_user',
        fieldsUpdated: Object.keys(data),
      },
    });

    return user;
  }

  static async updatePassword(userId: string, data: UserPasswordUpdate): Promise<User> {
    const user = UserService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const isValidPassword = await UserService.verifyPassword(data.currentPassword, user.passwordHash);
    if (!isValidPassword) {
      throw new Error('Current password is incorrect');
    }

    const passwordHash = await UserService.hashPassword(data.newPassword);
    user.passwordHash = passwordHash;
    user.updatedAt = new Date();
    UserService.users.set(userId, user);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.PASSWORD_CHANGED,
      userId,
      userEmail: user.email,
      userRole: user.role,
      success: true,
      details: {
        method: 'user_initiated',
      },
    });

    return user;
  }

  static async verifyEmail(token: string): Promise<User> {
    const user = Array.from(UserService.users.values()).find((u) => u.emailVerificationToken === token);

    if (!user) {
      throw new Error('Invalid or expired verification token');
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.updatedAt = new Date();
    UserService.users.set(user.id, user);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.EMAIL_VERIFIED,
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      success: true,
    });

    return user;
  }

  static async generatePasswordResetToken(email: string): Promise<string> {
    const user = UserService.findByEmail(email);
    if (!user) {
      throw new Error('User not found');
    }

    const resetToken = UserService.generateVerificationToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    user.passwordResetToken = resetToken;
    user.passwordResetExpires = expiresAt;
    user.updatedAt = new Date();
    UserService.users.set(user.id, user);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.PASSWORD_RESET_REQUESTED,
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      success: true,
      details: {
        method: 'email',
      },
    });

    return resetToken;
  }

  static async resetPassword(token: string, newPassword: string): Promise<User> {
    const user = Array.from(UserService.users.values()).find(
      (u) => u.passwordResetToken === token && u.passwordResetExpires && u.passwordResetExpires > new Date(),
    );

    if (!user) {
      throw new Error('Invalid or expired reset token');
    }

    const passwordHash = await UserService.hashPassword(newPassword);
    user.passwordHash = passwordHash;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.updatedAt = new Date();
    UserService.users.set(user.id, user);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.PASSWORD_RESET_COMPLETED,
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      success: true,
      details: {
        method: 'email_token',
      },
    });

    return user;
  }

  static async deactivateUser(userId: string): Promise<User> {
    const user = UserService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    user.isActive = false;
    user.updatedAt = new Date();
    UserService.users.set(userId, user);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.ACCOUNT_DEACTIVATED,
      userId,
      userEmail: user.email,
      userRole: user.role,
      success: true,
    });

    return user;
  }

  static async activateUser(userId: string): Promise<User> {
    const user = UserService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    user.isActive = true;
    user.updatedAt = new Date();
    UserService.users.set(userId, user);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.ACCOUNT_ACTIVATED,
      userId,
      userEmail: user.email,
      userRole: user.role,
      success: true,
    });

    return user;
  }

  static async deleteUser(userId: string): Promise<void> {
    const user = UserService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    UserService.users.delete(userId);
    UserService.emailIndex.delete(user.email);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.ADMIN_ACTION,
      userId,
      userEmail: user.email,
      userRole: user.role,
      success: true,
      details: {
        action: 'delete_user',
      },
    });
  }

  static async assignRole(userId: string, role: string): Promise<User> {
    const user = UserService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const previousRole = user.role;
    user.role = role as any;
    user.updatedAt = new Date();
    UserService.users.set(userId, user);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.ROLE_ASSIGNED,
      userId,
      userEmail: user.email,
      userRole: user.role,
      success: true,
      details: {
        previousRole,
        newRole: role,
      },
    });

    return user;
  }

  static validatePasswordStrength(password: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (password.length < 8) {
      errors.push('Password must be at least 8 characters long');
    }

    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    if (!/[0-9]/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  private static generateVerificationToken(): string {
    return uuidv4();
  }

  static getAllUsers(): User[] {
    return Array.from(UserService.users.values());
  }

  static getUserCount(): number {
    return UserService.users.size;
  }
}

export default UserService;
