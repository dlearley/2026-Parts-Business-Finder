import { logger, redactSensitiveData } from '../../services/logger.service';

describe('Logger Service', () => {
  it('should redact sensitive data', () => {
    const data = {
      password: 'secret_password',
      username: 'user1',
      nested: {
        token: 'secret_token',
        valid: true
      }
    };
    const redacted = redactSensitiveData(data);
    expect(redacted.password).toBe('***REDACTED***');
    expect(redacted.nested.token).toBe('***REDACTED***');
    expect(redacted.username).toBe('user1');
    expect(redacted.nested.valid).toBe(true);
  });

  it('should have logger defined', () => {
    expect(logger).toBeDefined();
    expect(typeof logger.info).toBe('function');
  });
});
