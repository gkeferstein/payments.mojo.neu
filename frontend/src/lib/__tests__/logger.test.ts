/**
 * Tests for logger
 */

import { logger } from '../logger';

// Mock console methods
const mockConsoleDebug = jest.spyOn(console, 'debug').mockImplementation();
const mockConsoleInfo = jest.spyOn(console, 'info').mockImplementation();
const mockConsoleWarn = jest.spyOn(console, 'warn').mockImplementation();
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation();

describe('logger', () => {
  const originalEnv = process.env.NODE_ENV;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    Object.defineProperty(process.env, 'NODE_ENV', { value: originalEnv, writable: true });
    mockConsoleDebug.mockRestore();
    mockConsoleInfo.mockRestore();
    mockConsoleWarn.mockRestore();
    mockConsoleError.mockRestore();
  });

  describe('in development mode', () => {
    beforeEach(() => {
      // @ts-expect-error - Force NODE_ENV for testing
      process.env.NODE_ENV = 'development';
    });

    it('should log debug messages', () => {
      logger.debug('Test debug message', 'TestContext', { data: 'test' });
      expect(mockConsoleDebug).toHaveBeenCalledWith(
        expect.stringContaining('[DEBUG]'),
        expect.anything()
      );
    });

    it('should log info messages', () => {
      logger.info('Test info message', 'TestContext');
      expect(mockConsoleInfo).toHaveBeenCalledWith(
        expect.stringContaining('[INFO]'),
        expect.anything()
      );
    });

    it('should log warn messages', () => {
      logger.warn('Test warn message', 'TestContext');
      expect(mockConsoleWarn).toHaveBeenCalledWith(
        expect.stringContaining('[WARN]'),
        expect.anything()
      );
    });

    it('should log error messages', () => {
      logger.error('Test error message', 'TestContext', { error: 'test' });
      expect(mockConsoleError).toHaveBeenCalledWith(
        expect.stringContaining('[ERROR]'),
        expect.anything()
      );
    });

    it('should include context in log messages', () => {
      logger.debug('Test message', 'MyContext');
      expect(mockConsoleDebug).toHaveBeenCalledWith(
        expect.stringContaining('[MyContext]'),
        expect.anything()
      );
    });
  });

  describe('in production mode', () => {
    beforeEach(() => {
      // @ts-expect-error - Force NODE_ENV for testing
      process.env.NODE_ENV = 'production';
    });

    it('should not log debug messages', () => {
      logger.debug('Test debug message', 'TestContext');
      expect(mockConsoleDebug).not.toHaveBeenCalled();
    });

    it('should not log info messages', () => {
      logger.info('Test info message', 'TestContext');
      expect(mockConsoleInfo).not.toHaveBeenCalled();
    });

    it('should not log warn messages', () => {
      logger.warn('Test warn message', 'TestContext');
      expect(mockConsoleWarn).not.toHaveBeenCalled();
    });

    it('should log error messages', () => {
      logger.error('Test error message', 'TestContext', { error: 'test' });
      expect(mockConsoleError).toHaveBeenCalledWith(
        expect.stringContaining('[ERROR]'),
        expect.anything()
      );
    });
  });
});
