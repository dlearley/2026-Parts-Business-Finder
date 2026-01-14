import { formatNumber, formatDate, truncate, slugify } from '@/lib/utils';

describe('Format Utilities', () => {
  describe('formatNumber', () => {
    it('should format number with commas', () => {
      expect(formatNumber(1000)).toBe('1,000');
      expect(formatNumber(1000000)).toBe('1,000,000');
    });
  });

  describe('formatDate', () => {
    it('should format date string correctly', () => {
      const date = '2023-01-01';
      expect(formatDate(date)).toBe('January 1, 2023');
    });

    it('should format Date object correctly', () => {
      const date = new Date(2023, 0, 1);
      expect(formatDate(date)).toBe('January 1, 2023');
    });
  });

  describe('truncate', () => {
    it('should truncate text longer than maxLength', () => {
      expect(truncate('Hello World', 5)).toBe('Hello...');
    });

    it('should not truncate text shorter than maxLength', () => {
      expect(truncate('Hello', 10)).toBe('Hello');
    });
  });

  describe('slugify', () => {
    it('should convert text to slug', () => {
      expect(slugify('Hello World!')).toBe('hello-world');
      expect(slugify('Next.js is Awesome')).toBe('nextjs-is-awesome');
    });
  });
});
