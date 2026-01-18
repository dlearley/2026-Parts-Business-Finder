import { getEnv } from '../../src/config/env';

describe('getEnv', () => {
  it('applies defaults when variables are missing', () => {
    const env = getEnv({});

    expect(env).toEqual(
      expect.objectContaining({
        NODE_ENV: 'development',
        PORT: 3000,
        LOG_LEVEL: 'info',
        APP_VERSION: 'dev',
      }),
    );
  });

  it('throws for invalid values', () => {
    expect(() =>
      getEnv({
        NODE_ENV: 'nope',
      } as unknown as NodeJS.ProcessEnv),
    ).toThrow(/Invalid environment variables/);
  });
});
