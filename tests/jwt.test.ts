import { describe, it, expect } from 'vitest';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../src/utils/jwt';
import { TokenPayload } from '../src/types';

describe('JWT Utilities', () => {
  const samplePayload: TokenPayload = {
    userId: '123e4567-e89b-12d3-a456-426614174000',
    email: 'test@example.com',
    name: 'Test User',
    role: 'USER',
  };

  it('generates and verifies valid access token', () => {
    const token = generateAccessToken(samplePayload);
    expect(typeof token).toBe('string');
    expect(token.length).toBeGreaterThan(20);

    const decoded = verifyAccessToken(token);
    expect(decoded.userId).toBe(samplePayload.userId);
    expect(decoded.email).toBe(samplePayload.email);
    expect(decoded.role).toBe(samplePayload.role);
  });

  it('generates and verifies valid refresh token', () => {
    const token = generateRefreshToken(samplePayload);
    expect(typeof token).toBe('string');

    const decoded = verifyRefreshToken(token);
    expect(decoded.userId).toBe(samplePayload.userId);
    expect(decoded.email).toBe(samplePayload.email);
  });

  it('throws UnauthorizedError when invalid access token is provided', () => {
    expect(() => verifyAccessToken('invalid.jwt.token')).toThrow();
  });
});
