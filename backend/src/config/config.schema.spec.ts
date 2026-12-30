import { randomBytes } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule, ConfigService, ConfigType } from '@nestjs/config';
import { appConfig, jwtConfig } from './configuration';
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
    DOMAIN: 'localhost',
    AVATARS_DIR: '/tmp',
    DATABASE_URL: `postgresql://sentinel_test:${dbPassword}@localhost:5432/sentinel_test`,
    POSTGRES_USER: 'sentinel_test',
    POSTGRES_PASSWORD: dbPassword,
    POSTGRES_DB: 'sentinel_test',
    JWT_SECRET: randomBytes(32).toString('hex'),
    JWT_ACCESS_EXPIRES_IN: '15m',
    JWT_REFRESH_EXPIRES_IN: '7d',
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
    // Test 1: the environment from validEnv() must pass without errors
    it('passes validation', () => {
      expectValid(validEnv());
    });
    // Test 2: if NODE_ENV and PORT are missing, Joi applies their default values
    it('applies the defaults of NODE_ENV and PORT', () => {
      const env = validEnv(); // valid environment
      delete env.NODE_ENV;
      delete env.PORT;

      const value = expectValid(env); // valid and returns the data with the defaults applied

      expect(value.NODE_ENV).toBe('development'); // .default('development') of schema
      expect(value.PORT).toBe(3001);
    });
    // Test 3: Joi converts the string '4000' to the number 4000
    it('converts PORT to a number', () => {
      const value = expectValid({ ...validEnv(), PORT: '4000' });
      expect(value.PORT).toBe(4000);
    });
  });
  describe('JWT_SECRET', () => {
    // 63 chars must fail
    it('rejects a secret of 63 characters', () => {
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
  describe('DOMAIN', () => {
    // The WebSocket handshake builds https://<DOMAIN> from it: a scheme,
    // port or path here would make that Origin never match
    it.each(['https://localhost', 'localhost:443', 'localhost/app', ''])(
      'rejects DOMAIN=%j',
      (domain) => {
        expectInvalid({ ...validEnv(), DOMAIN: domain }, 'DOMAIN');
      },
    );

    it('rejects a missing DOMAIN', () => {
      expectInvalid({ ...validEnv(), DOMAIN: undefined }, 'DOMAIN');
    });

    it.each(['localhost', 'sentinel.example.com'])(
      'accepts DOMAIN=%s',
      (domain) => {
        expectValid({ ...validEnv(), DOMAIN: domain });
      },
    );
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

    describe.each(['JWT_ACCESS_EXPIRES_IN', 'JWT_REFRESH_EXPIRES_IN'])(
      '%s',
      (key) => {
        it.each(['15', '15 m', '15w', 'forever'])('rejects %s', (value) => {
          expectInvalid({ ...validEnv(), [key]: value }, key);
        });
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
      'AVATARS_DIR',
      'DATABASE_URL',
      'POSTGRES_USER',
      'POSTGRES_PASSWORD',
      'POSTGRES_DB',
      'JWT_SECRET',
      'JWT_ACCESS_EXPIRES_IN',
      'JWT_REFRESH_EXPIRES_IN',
      'ELASTICSEARCH_URL',
      'ELASTICSEARCH_USER',
    ])('rejects the env when %s is missing', (key) => {
      const env = validEnv();
      delete env[key];
      expectInvalid(env, key);
    });
  });
});

describe('ConfigModule.forRoot', () => {
  // Saves the real process.env to restore it after each test
  const ORIGINAL_ENV = process.env;
  // The env of the current test, to compare it with the injected values
  let env: Record<string, string>;

  beforeEach(() => {
    // Valid env from validEnv(), with a PORT different from the default
    env = { ...validEnv(), PORT: '4000' };
    process.env = { ...ORIGINAL_ENV, ...env };
  });

  afterEach(() => {
    // Puts back the original env so no test leaks into another
    process.env = ORIGINAL_ENV;
  });

  // Builds a Nest module with the same ConfigModule setup as AppModule
  function compileConfigModule(): Promise<TestingModule> {
    return Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          ignoreEnvFile: true, // never read the real ../.env
          load: [appConfig, jwtConfig],
          validationSchema: configSchema,
        }),
      ],
    }).compile();
  }

  it('injects appConfig with the values from the env', async () => {
    const moduleRef = await compileConfigModule();

    // appConfig.KEY is the injection token created by registerAs('app')
    const app = moduleRef.get<ConfigType<typeof appConfig>>(appConfig.KEY);

    expect(app).toEqual({
      nodeEnv: 'test',
      port: 4000,
      domain: 'localhost',
      avatarsDir: '/tmp',
    });
  });

  it('injects jwtConfig with the values from the env', async () => {
    const moduleRef = await compileConfigModule();

    const jwt = moduleRef.get<ConfigType<typeof jwtConfig>>(jwtConfig.KEY);

    expect(jwt).toEqual({
      secret: env.JWT_SECRET,
      accessExpiresIn: '15m',
      refreshExpiresIn: '7d',
    });
  });

  it('exposes the namespaces through ConfigService', async () => {
    const moduleRef = await compileConfigModule();
    const config = moduleRef.get(ConfigService);

    // 'namespace.property' is how the rest of the app will read them
    expect(config.get<string>('jwt.secret')).toBe(env.JWT_SECRET);
    expect(config.get<number>('app.port')).toBe(4000);
  });

  it('refuses to boot with a weak JWT_SECRET', async () => {
    process.env.JWT_SECRET = 'a'.repeat(63);

    // The schema runs inside forRoot, so compile() must reject
    await expect(compileConfigModule()).rejects.toThrow(/JWT_SECRET/);
  });
});
