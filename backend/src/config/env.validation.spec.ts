// The decorators need reflect-metadata. NestJS loads it at startup, but this
// test calls validate() on its own.
import 'reflect-metadata';
import { validate } from './env.validation.js';

// A configuration that respects every rule: each test starts from it and
// breaks one thing only.
const valid = {
  DATABASE_URL: 'postgresql://localhost:5432/esgourde_test',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
  JWT_REFRESH_SECRET: 'y'.repeat(32),
  BACKEND_PORT: '3000',
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1025',
  MAIL_FROM: 'Esgourde <no-reply@esgourde.local>',
  PUBLIC_URL: 'http://localhost:3000',
};

describe('validate', () => {
  it('accepts a valid configuration and converts the port to a number', () => {
    const result = validate(valid);

    expect(result.BACKEND_PORT).toBe(3000);
  });

  it('rejects a missing secret', () => {
    const config = { ...valid, JWT_ACCESS_SECRET: undefined };

    expect(() => validate(config)).toThrow('JWT_ACCESS_SECRET');
  });

  it('rejects a secret shorter than 32 characters', () => {
    const config = { ...valid, JWT_ACCESS_SECRET: 'x'.repeat(31) };

    expect(() => validate(config)).toThrow(
      'JWT_ACCESS_SECRET must be longer than or equal to 32 characters',
    );
  });

  it('rejects a port that is not a number', () => {
    const config = { ...valid, BACKEND_PORT: 'abc' };

    expect(() => validate(config)).toThrow('BACKEND_PORT');
  });

  it('lists every invalid variable in a single error', () => {
    const config = { ...valid, DATABASE_URL: '', BACKEND_PORT: 'abc' };

    expect(() => validate(config)).toThrow(/DATABASE_URL[\s\S]*BACKEND_PORT/);
  });
});
