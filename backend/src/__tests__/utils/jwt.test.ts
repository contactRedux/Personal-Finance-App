import jwt from 'jsonwebtoken';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/jwt';

const payload = { sub: 'user-id-1', email: 'test@example.com', role: 'USER' };

describe('signAccessToken', () => {
  it('returns a string', () => {
    const token = signAccessToken(payload);
    expect(typeof token).toBe('string');
    expect(token.split('.').length).toBe(3); // JWT has 3 parts
  });

  it('encodes the correct payload', () => {
    const token = signAccessToken(payload);
    const decoded = jwt.decode(token) as Record<string, string>;
    expect(decoded.sub).toBe(payload.sub);
    expect(decoded.email).toBe(payload.email);
    expect(decoded.role).toBe(payload.role);
  });
});

describe('signRefreshToken', () => {
  it('returns a string', () => {
    const token = signRefreshToken(payload);
    expect(typeof token).toBe('string');
  });

  it('produces a different token from access token', () => {
    const access = signAccessToken(payload);
    const refresh = signRefreshToken(payload);
    expect(access).not.toBe(refresh);
  });
});

describe('verifyRefreshToken', () => {
  it('returns the original payload', () => {
    const token = signRefreshToken(payload);
    const result = verifyRefreshToken(token);
    expect(result.sub).toBe(payload.sub);
    expect(result.email).toBe(payload.email);
    expect(result.role).toBe(payload.role);
  });

  it('throws for an invalid token', () => {
    expect(() => verifyRefreshToken('invalid.token.here')).toThrow();
  });

  it('throws for a token signed with the wrong secret', () => {
    const badToken = jwt.sign(payload, 'wrong_secret_entirely');
    expect(() => verifyRefreshToken(badToken)).toThrow();
  });
});
