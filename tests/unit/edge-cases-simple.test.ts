/**
 * Edge Cases Tests - Simplified
 * Tests for critical edge cases that were identified and fixed
 */

import { parseMetadata } from '../../src/utils/database-helpers';

describe('Edge Cases - JSON-Parsing', () => {
  describe('parseMetadata', () => {
    it('should handle null values', () => {
      const result = parseMetadata(null);
      expect(result).toEqual({});
    });

    it('should handle undefined values', () => {
      const result = parseMetadata(undefined);
      expect(result).toEqual({});
    });

    it('should handle empty strings', () => {
      const result = parseMetadata('');
      expect(result).toEqual({});
    });

    it('should handle valid JSON strings', () => {
      const metadata = { key: 'value', number: 123 };
      const result = parseMetadata(JSON.stringify(metadata));
      expect(result).toEqual(metadata);
    });

    it('should handle invalid JSON strings gracefully', () => {
      const result = parseMetadata('{ invalid json }');
      expect(result).toEqual({});
    });

    it('should handle already parsed objects', () => {
      const metadata = { key: 'value' };
      const result = parseMetadata(metadata);
      expect(result).toEqual(metadata);
    });

    it('should handle arrays by returning empty object', () => {
      const result = parseMetadata([1, 2, 3]);
      expect(result).toEqual({});
    });

    it('should handle circular references gracefully', () => {
      const obj: any = { key: 'value' };
      obj.circular = obj; // Create circular reference

      const result = parseMetadata(obj);
      expect(result).toEqual({});
    });

    it('should handle numbers and booleans by returning empty object', () => {
      expect(parseMetadata(123)).toEqual({});
      expect(parseMetadata(true)).toEqual({});
    });

    it('should handle whitespace-only strings', () => {
      expect(parseMetadata('   ')).toEqual({});
      expect(parseMetadata('\n\t')).toEqual({});
    });
  });
});




