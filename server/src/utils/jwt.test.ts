import { generateToken, verifyToken, decodeToken, JwtPayload } from '@/utils/jwt';

describe('jwt', () => {
  const mockPayload: JwtPayload = {
    userId: 'test-user-123',
    username: 'testuser',
    sectId: 'test-sect-456',
    role: 'master',
  };

  describe('generateToken', () => {
    it('should generate a valid JWT token', () => {
      const token = generateToken(mockPayload);

      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3);
    });

    it('should generate different tokens for different payloads', () => {
      const payload1: JwtPayload = { userId: '1', username: 'user1' };
      const payload2: JwtPayload = { userId: '2', username: 'user2' };

      const token1 = generateToken(payload1);
      const token2 = generateToken(payload2);

      expect(token1).not.toBe(token2);
    });
  });

  describe('verifyToken', () => {
    it('should return payload for valid token', () => {
      const token = generateToken(mockPayload);
      const result = verifyToken(token);

      expect(result).not.toBeNull();
      expect(result?.userId).toBe(mockPayload.userId);
      expect(result?.username).toBe(mockPayload.username);
      expect(result?.sectId).toBe(mockPayload.sectId);
      expect(result?.role).toBe(mockPayload.role);
    });

    it('should return null for invalid token', () => {
      const result = verifyToken('invalid-token');
      expect(result).toBeNull();
    });

    it('should return null for expired token', () => {
      const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJ0ZXN0IiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE1MTYyMzkwMjJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
      const result = verifyToken(expiredToken);
      expect(result).toBeNull();
    });

    it('should return null for tampered token', () => {
      const token = generateToken(mockPayload);
      const parts = token.split('.');
      parts[2] = 'tampered-signature';
      const tamperedToken = parts.join('.');

      const result = verifyToken(tamperedToken);
      expect(result).toBeNull();
    });
  });

  describe('decodeToken', () => {
    it('should decode token without verification', () => {
      const token = generateToken(mockPayload);
      const result = decodeToken(token);

      expect(result).not.toBeNull();
      expect(result?.userId).toBe(mockPayload.userId);
      expect(result?.username).toBe(mockPayload.username);
    });

    it('should return null for malformed token', () => {
      const result = decodeToken('not.a.jwt');
      expect(result).toBeNull();
    });

    it('should return null for empty string', () => {
      const result = decodeToken('');
      expect(result).toBeNull();
    });
  });

  it('should work with minimal payload', () => {
    const minimalPayload: JwtPayload = {
      userId: 'minimal-user',
      username: 'minimal',
    };

    const token = generateToken(minimalPayload);
    const verified = verifyToken(token);

    expect(verified?.userId).toBe('minimal-user');
    expect(verified?.username).toBe('minimal');
    expect(verified?.sectId).toBeUndefined();
    expect(verified?.role).toBeUndefined();
  });
});
