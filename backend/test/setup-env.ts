import { randomBytes } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/*
 * Test-only environment so AppModule passes the config validation in CI,
 * where there is no .env. Secrets are generated on every run: nothing real
 * is committed and real values from the shell are never used by the tests.
 */
const dbPassword = randomBytes(16).toString('hex');

process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.DOMAIN = 'localhost';
process.env.AVATARS_DIR = mkdtempSync(join(tmpdir(), 'avatars-'));
process.env.POSTGRES_USER = 'sentinel_test';
process.env.POSTGRES_PASSWORD = dbPassword;
process.env.POSTGRES_DB = 'sentinel_test';
process.env.DATABASE_URL = `postgresql://sentinel_test:${dbPassword}@localhost:5432/sentinel_test`;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';
process.env.ELASTICSEARCH_URL = 'http://localhost:9200';
process.env.ELASTICSEARCH_USER = 'sentinel_test';
process.env.ELASTICSEARCH_PASSWORD = '';
process.env.VIRUSTOTAL_API_KEY = '';
