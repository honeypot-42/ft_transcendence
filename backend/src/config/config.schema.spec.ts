import { randomBytes } from 'node:crypto';
import { configSchema } from './config.schema';

/* 
    Same options ConfigModule.forRoot uses by default, so these tests check
    exactly what happens when the app boots
*/
const VALIDATION_OPTIONS = { allowUnknown: true, abortEarly: false };

function validEnv(): Record<string, string> {
  const dbPassword = randomBytes(16).toString('hex');
  // JWT_SECRET 64 chars
  return {
    NODE_ENV: 'test',
    PORT: '3001',
    DATABASE_URL: `postgresql://sentinel_test:${dbPassword}@localhost:5432/sentinel_test`,
    POSTGRES_USER: 'sentinel_test',
    POSTGRES_PASSWORD: dbPassword,
    POSTGRES_DB: 'sentinel_test',
    JWT_SECRET: randomBytes(32).toString('hex'),
    JWT_EXPIRES_IN: '15m',
    ELASTICSEARCH_URL: 'http://localhost:9200',
    ELASTICSEARCH_USER: 'sentinel_test',
    ELASTICSEARCH_PASSWORD: '',
    VIRUSTOTAL_API_KEY: '',
  };
}

function validate(env: Record<string, string | undefined>) {
  return configSchema.validate(env, VALIDATION_OPTIONS);
}

// Fails the test with the Joi message if the env is unexpectedly rejected
function expectValid(
  env: Record<string, string | undefined>,
): Record<string, unknown> {
  const result = validate(env);
  expect(result.error?.message).toBeUndefined();
  return result.value as Record<string, unknown>;
}

function expectInvalid(
  env: Record<string, string | undefined>,
  key: string,
): void {
  const { error } = validate(env);
  expect(error).toBeDefined();
  expect(error?.details.map((d) => d.path.join('.'))).toContain(key);
}

describe('configSchema', () => {
  describe('valid environment', () => {
    // Test 1: to validate the enviromnt of validEnv() he have to pass without errors
    it('passes validation', () => {
      expectValid(validEnv());
    });
    // Test 2: if NODE_ENV and PORT are missed, Joi put their valors by default
    it('applies the defaults of NODE_ENV and PORT', () => {
      const env = validEnv(); // valid environment
      delete env.NODE_ENV;
      delete env.PORT;

      const value = expectValid(env); // valid and return the data with default aplicated

      expect(value.NODE_ENV).toBe('development'); // .default('develoment') of schema
      expect(value.PORT).toBe(3001);
    });
    // Test 3: Joi converts the string '4000' at number 4000
    it('converts PORT to a number', () => {
      const value = expectValid({ ...validEnv(), PORT: '4000' });
      expect(value.PORT).toBe(4000);
    });
  });
  describe('JWT_SECRET', () => {
    // 63 chars must fail
    it('rejects a secret of a 63 characters', () => {
      expectInvalid(
        { ...validEnv(), JWT_SECRET: 'a'.repeat(63) },
        'JWT_SECRET',
      );
    });
    // 64 chars must pass
    it('accepts a secret of exactly 64 characters', () => {
      expectValid({ ...validEnv(), JWT_SECRET: 'a'.repeat(64) });
    });
  });

  describe('PORT', () => {
    it.each(['80', '1023', '49152', 'abc'])('rejects PORT=%s', (port) => {
      expectInvalid({ ...validEnv(), PORT: port }, 'PORT');
    });

    it.each(['1024', '49151'])('accepts PORT=%s', (port) => {
      expectValid({ ...validEnv(), PORT: port });
    });
  });
  describe('NODE_ENV', () => {
    it('rejects NODE_ENV=staging', () => {
      expectInvalid({ ...validEnv(), NODE_ENV: 'staging' }, 'NODE_ENV');
    });
  });

  describe('ELASTICSEARCH_PASSWORD', () => {
    // Helper: a valid production env with the given password
    const production = (password?: string) => ({
      ...validEnv(),
      NODE_ENV: 'production',
      ELASTICSEARCH_PASSWORD: password,
    });
    it('rejects an empty password in production', () => {
      expectInvalid(production(''), 'ELASTICSEARCH_PASSWORD');
    });

    it('rejects a missing password in production', () => {
      expectInvalid(production(undefined), 'ELASTICSEARCH_PASSWORD');
    });

    it('rejects a password shorter than 32 characters in production', () => {
      expectInvalid(production('a'.repeat(31)), 'ELASTICSEARCH_PASSWORD');
    });

    it('accepts a password of 32 characters in production', () => {
      expectValid(production('a'.repeat(32)));
    });
    it('allows an empty password in development', () => {
      expectValid({
        ...validEnv(),
        NODE_ENV: 'development',
        ELASTICSEARCH_PASSWORD: '',
      });
    });
  });
  describe('formats', () => {
    it('rejects a DATABASE_URL that is not postgres', () => {
      expectInvalid(
        { ...validEnv(), DATABASE_URL: 'mysql://user:pass@localhost/db' },
        'DATABASE_URL',
      );
    });

    it.each(['15', '15 m', '15w', 'forever'])(
      'rejects JWT_EXPIRES_IN=%s',
      (expiresIn) => {
        expectInvalid(
          { ...validEnv(), JWT_EXPIRES_IN: expiresIn },
          'JWT_EXPIRES_IN',
        );
      },
    );

    it('rejects an ELASTICSEARCH_URL that is not http(s)', () => {
      expectInvalid(
        { ...validEnv(), ELASTICSEARCH_URL: 'ftp://localhost:9200' },
        'ELASTICSEARCH_URL',
      );
    });
  });

  describe('required variables', () => {
    it.each([
      'DATABASE_URL',
      'POSTGRES_USER',
      'POSTGRES_PASSWORD',
      'POSTGRES_DB',
      'JWT_SECRET',
      'JWT_EXPIRES_IN',
      'ELASTICSEARCH_URL',
      'ELASTICSEARCH_USER',
    ])('rejects the env when %s is missing', (key) => {
      const env = validEnv();
      delete env[key];
      expectInvalid(env, key);
    });
  });
});
