import { body, validationResult } from 'express-validator';
import { Request, Response, NextFunction } from 'express';
import { passwordService } from '../services/password.service';
import { rbacService } from '../services/rbac.service';

/**
 * Common validation rules
 */
export const emailValidation = body('email')
  .isEmail()
  .normalizeEmail()
  .withMessage('Must be a valid email address');

export const passwordValidation = body('password')
  .custom((value) => {
    const result = passwordService.validatePassword(value);
    if (!result.isValid) {
      throw new Error(result.errors.join(', '));
    }
    return true;
  });

export const requiredStringValidation = (field: string, minLength: number = 1) =>
  body(field)
    .isString()
    .isLength({ min: minLength })
    .withMessage(`${field} must be at least ${minLength} characters long`)
    .trim();

export const requiredNumberValidation = (field: string, min?: number, max?: number) =>
  body(field)
    .isFloat({ min, max })
    .withMessage(`${field} must be a valid number${min !== undefined ? ` greater than or equal to ${min}` : ''}${max !== undefined ? ` and less than or equal to ${max}` : ''}`)
    .toFloat();

export const requiredBooleanValidation = (field: string) =>
  body(field)
    .isBoolean()
    .withMessage(`${field} must be a boolean value`)
    .toBoolean();

export const optionalStringValidation = (field: string, maxLength?: number) =>
  body(field)
    .optional()
    .isString()
    .trim()
    .isLength({ max: maxLength || 1000 })
    .withMessage(`${field} must be a string${maxLength ? ` no longer than ${maxLength} characters` : ''}`);

/**
 * Organization validation rules
 */
export const organizationNameValidation = body('name')
  .isString()
  .isLength({ min: 1, max: 100 })
  .withMessage('Organization name must be between 1 and 100 characters')
  .trim();

export const organizationTierValidation = body('tier')
  .isIn(['free', 'basic', 'premium', 'enterprise'])
  .withMessage('Tier must be one of: free, basic, premium, enterprise');

export const organizationStatusValidation = body('status')
  .isIn(['active', 'suspended', 'inactive'])
  .withMessage('Status must be one of: active, suspended, inactive');

/**
 * Parts validation rules
 */
export const partNumberValidation = body('partNumber')
  .isString()
  .isLength({ min: 1, max: 50 })
  .withMessage('Part number must be between 1 and 50 characters')
  .trim()
  .matches(/^[A-Za-z0-9\-_]+$/)
  .withMessage('Part number can only contain letters, numbers, hyphens, and underscores');

export const partNameValidation = body('name')
  .isString()
  .isLength({ min: 1, max: 200 })
  .withMessage('Part name must be between 1 and 200 characters')
  .trim();

export const partCategoryValidation = body('category')
  .isString()
  .isLength({ min: 1, max: 100 })
  .withMessage('Part category must be between 1 and 100 characters')
  .trim();

export const partPriceValidation = body('price')
  .isFloat({ min: 0 })
  .withMessage('Price must be a non-negative number')
  .toFloat();

export const partStockValidation = body('stock')
  .isInt({ min: 0 })
  .withMessage('Stock must be a non-negative integer')
  .toInt();

export const partMinimumStockValidation = body('minimumStock')
  .isInt({ min: 0 })
  .withMessage('Minimum stock must be a non-negative integer')
  .toInt();

/**
 * Business validation rules
 */
export const businessNameValidation = body('name')
  .isString()
  .isLength({ min: 1, max: 200 })
  .withMessage('Business name must be between 1 and 200 characters')
  .trim();

export const businessTypeValidation = body('type')
  .isString()
  .isLength({ min: 1, max: 100 })
  .withMessage('Business type must be between 1 and 100 characters')
  .trim();

export const addressValidation = {
  street: body('address.street')
    .isString()
    .isLength({ min: 1, max: 200 })
    .withMessage('Street address must be between 1 and 200 characters')
    .trim(),
  city: body('address.city')
    .isString()
    .isLength({ min: 1, max: 100 })
    .withMessage('City must be between 1 and 100 characters')
    .trim(),
  state: body('address.state')
    .isString()
    .isLength({ min: 1, max: 100 })
    .withMessage('State/Province must be between 1 and 100 characters')
    .trim(),
  country: body('address.country')
    .isString()
    .isLength({ min: 1, max: 100 })
    .withMessage('Country must be between 1 and 100 characters')
    .trim(),
  postalCode: body('address.postalCode')
    .isString()
    .isLength({ min: 1, max: 20 })
    .withMessage('Postal code must be between 1 and 20 characters')
    .trim(),
};

export const contactValidation = {
  email: body('contact.email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Must be a valid email address'),
  phone: body('contact.phone')
    .optional()
    .isString()
    .isLength({ min: 1, max: 30 })
    .withMessage('Phone number must be between 1 and 30 characters')
    .trim(),
  website: body('contact.website')
    .optional()
    .isURL()
    .withMessage('Must be a valid URL'),
};

/**
 * Pagination validation
 */
export const paginationValidation = {
  page: body('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),
  limit: body('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
    .toInt(),
  sortBy: body('sortBy')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('SortBy must be between 1 and 50 characters')
    .trim(),
  sortOrder: body('sortOrder')
    .optional()
    .isIn(['asc', 'desc', 'ASC', 'DESC'])
    .withMessage('SortOrder must be asc or desc'),
};

/**
 * Validation result handler
 */
export function handleValidationErrors(req: Request, res: Response, next: NextFunction): void {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(error => ({
        field: error.type === 'field' ? error.path : 'unknown',
        message: error.msg,
      })),
      requestId: (req as any).id,
    });
    return;
  }
  next();
}

/**
 * Custom validation functions
 */
export const validateUniqueEmail = (email: string): Promise<boolean> => {
  // TODO: Check against database for email uniqueness
  // For now, always return true
  return Promise.resolve(true);
};

export const validatePartNumberUnique = (partNumber: string, organizationId: string): Promise<boolean> => {
  // TODO: Check against database for part number uniqueness within organization
  // For now, always return true
  return Promise.resolve(true);
};

export const validateUserPermissions = (userId: string, permissions: string[]): Promise<boolean> => {
  // TODO: Validate user has required permissions
  // For now, always return true
  return Promise.resolve(true);
};