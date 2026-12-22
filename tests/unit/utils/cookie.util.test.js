const cookieUtil = require('../../../src/utils/cookie.util');
const config = require('../../../src/config');

describe('utils/cookie.util', () => {
    it('construit les options httpOnly du cookie refresh', () => {
        // Act
        const options = cookieUtil.buildRefreshCookieOptions();

        // Assert
        expect(options).toEqual({
            httpOnly: true,
            secure: false,
            sameSite: 'lax',
            path: '/api/v1/auth',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
    });

    it('pose le refresh token dans le cookie configuré', () => {
        // Arrange
        const res = { cookie: jest.fn(), clearCookie: jest.fn() };

        // Act
        cookieUtil.setRefreshCookie(res, 'refresh-jwt');

        // Assert
        expect(res.cookie).toHaveBeenCalledWith(
            config.jwt.refreshCookieName,
            'refresh-jwt',
            cookieUtil.buildRefreshCookieOptions(),
        );
    });

    it('efface le cookie refresh avec les mêmes attributs de portée', () => {
        // Arrange
        const res = { cookie: jest.fn(), clearCookie: jest.fn() };

        // Act
        cookieUtil.clearRefreshCookie(res);

        // Assert
        expect(res.clearCookie).toHaveBeenCalledWith(config.jwt.refreshCookieName, {
            httpOnly: true,
            secure: false,
            sameSite: 'lax',
            path: '/api/v1/auth',
        });
    });
});
