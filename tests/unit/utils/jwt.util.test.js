const jwt = require('jsonwebtoken');

const jwtUtil = require('../../../src/utils/jwt.util');
const config = require('../../../src/config');
const { buildUser } = require('../../fixtures/users.fixture');

describe('utils/jwt.util', () => {
    it('génère un access token avec les bons claims', () => {
        // Arrange
        const user = buildUser({ id: 'user-1', tokenVersion: 2 });

        // Act
        const token = jwtUtil.generateAccessToken(user);
        const decoded = jwt.verify(token, config.jwt.accessSecret);

        // Assert
        expect(decoded).toMatchObject({
            userId: user.id,
            tokenVersion: user.tokenVersion,
            type: 'access',
        });
        expect(decoded.exp).toBeGreaterThan(decoded.iat);
    });

    it('génère une paire access + refresh correctement typée', () => {
        // Arrange
        const user = buildUser();

        // Act
        const { accessToken, refreshToken } = jwtUtil.generateAuthTokens(user);

        // Assert
        expect(jwt.decode(accessToken).type).toBe('access');
        expect(jwt.decode(refreshToken).type).toBe('refresh');
    });

    it('signe l’access et le refresh avec des secrets distincts', () => {
        // Arrange
        const user = buildUser();

        // Act
        const { accessToken, refreshToken } = jwtUtil.generateAuthTokens(user);

        // Assert
        expect(() => jwt.verify(accessToken, config.jwt.refreshSecret)).toThrow();
        expect(() => jwt.verify(refreshToken, config.jwt.accessSecret)).toThrow();
        expect(jwt.verify(refreshToken, config.jwt.refreshSecret).userId).toBe(user.id);
    });

    it('vérifie un access token et refuse un refresh token', () => {
        // Arrange
        const user = buildUser();
        const { accessToken, refreshToken } = jwtUtil.generateAuthTokens(user);

        // Act
        const payload = jwtUtil.verifyAccessToken(accessToken);

        // Assert
        expect(payload).toMatchObject({ userId: user.id, type: 'access' });
        expect(() => jwtUtil.verifyAccessToken(refreshToken)).toThrow();
    });

    it('vérifie un refresh token et refuse un access token', () => {
        // Arrange
        const user = buildUser();
        const { accessToken, refreshToken } = jwtUtil.generateAuthTokens(user);

        // Act
        const payload = jwtUtil.verifyRefreshToken(refreshToken);

        // Assert
        expect(payload).toMatchObject({ userId: user.id, type: 'refresh' });
        expect(() => jwtUtil.verifyRefreshToken(accessToken)).toThrow();
    });

    it('refuse un jeton dont le type ne correspond pas au secret utilisé', () => {
        // Arrange
        const wrongTypeToken = jwt.sign({ userId: 'user-1', type: 'refresh' }, config.jwt.accessSecret);

        // Act & Assert
        expect(() => jwtUtil.verifyAccessToken(wrongTypeToken)).toThrow(/Type de jeton invalide/);
    });
});
