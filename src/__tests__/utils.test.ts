import {
  cn,
  formatPrice,
  formatNumber,
  slugify,
  truncate,
  getStockStatusColor,
  getStockStatusLabel,
  getRatingStars,
  isValidEmail,
  getInitials,
  parseJSON,
} from '@/lib/utils';

describe('cn utility', () => {
  it('should merge class names', () => {
    expect(cn('foo', 'bar')).toBe('foo bar');
  });

  it('should handle conditional classes', () => {
    expect(cn('foo', false && 'bar', 'baz')).toBe('foo baz');
  });

  it('should merge Tailwind classes correctly', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
  });
});

describe('formatPrice', () => {
  it('should format price with default currency', () => {
    expect(formatPrice(100)).toBe('$100.00');
  });

  it('should format price with decimals', () => {
    expect(formatPrice(99.99)).toBe('$99.99');
  });

  it('should format large prices with commas', () => {
    expect(formatPrice(1000000)).toBe('$1,000,000.00');
  });
});

describe('formatNumber', () => {
  it('should format number with commas', () => {
    expect(formatNumber(1234567)).toBe('1,234,567');
  });
});

describe('slugify', () => {
  it('should convert text to slug', () => {
    expect(slugify('Hello World')).toBe('hello-world');
  });

  it('should remove special characters', () => {
    expect(slugify('Hello, World!')).toBe('hello-world');
  });

  it('should handle multiple spaces', () => {
    expect(slugify('Hello   World')).toBe('hello-world');
  });
});

describe('truncate', () => {
  it('should truncate long text', () => {
    expect(truncate('Hello World', 8)).toBe('Hello...');
  });

  it('should not truncate short text', () => {
    expect(truncate('Hello', 10)).toBe('Hello');
  });
});

describe('getStockStatusColor', () => {
  it('should return green for in_stock', () => {
    expect(getStockStatusColor('in_stock')).toContain('green');
  });

  it('should return red for out_of_stock', () => {
    expect(getStockStatusColor('out_of_stock')).toContain('red');
  });
});

describe('getStockStatusLabel', () => {
  it('should return readable label', () => {
    expect(getStockStatusLabel('in_stock')).toBe('In Stock');
    expect(getStockStatusLabel('out_of_stock')).toBe('Out of Stock');
    expect(getStockStatusLabel('pre_order')).toBe('Pre-Order');
  });
});

describe('getRatingStars', () => {
  it('should return correct stars for full rating', () => {
    expect(getRatingStars(5)).toEqual(['full', 'full', 'full', 'full', 'full']);
  });

  it('should return correct stars for partial rating', () => {
    expect(getRatingStars(3.5)).toEqual(['full', 'full', 'full', 'half', 'empty']);
  });

  it('should return correct stars for zero rating', () => {
    expect(getRatingStars(0)).toEqual(['empty', 'empty', 'empty', 'empty', 'empty']);
  });
});

describe('isValidEmail', () => {
  it('should validate correct email', () => {
    expect(isValidEmail('test@example.com')).toBe(true);
  });

  it('should reject invalid email', () => {
    expect(isValidEmail('invalid-email')).toBe(false);
    expect(isValidEmail('test@')).toBe(false);
    expect(isValidEmail('@example.com')).toBe(false);
  });
});

describe('getInitials', () => {
  it('should return initials from name', () => {
    expect(getInitials('John Doe')).toBe('JD');
  });

  it('should handle single name', () => {
    expect(getInitials('John')).toBe('J');
  });

  it('should limit to 2 characters', () => {
    expect(getInitials('John Michael Doe')).toBe('JM');
  });
});

describe('parseJSON', () => {
  it('should parse valid JSON', () => {
    expect(parseJSON('{"key": "value"}', {})).toEqual({ key: 'value' });
  });

  it('should return fallback for invalid JSON', () => {
    expect(parseJSON('invalid', { default: true })).toEqual({ default: true });
  });

  it('should return fallback for empty string', () => {
    expect(parseJSON('', [])).toEqual([]);
  });
});
