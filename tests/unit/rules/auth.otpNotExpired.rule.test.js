const rules = require('../../../src/rules');
const errors = require('../../../src/errors');

describe('rules/auth.otpNotExpired.rule', () => {
    it('ne lève rien si la date d’expiration est dans le futur', () => {
        // Arrange
        const otpCode = { expiresAt: new Date('2026-12-21T12:10:00.000Z') };
        const now = new Date('2026-12-21T12:00:00.000Z');

        // Act & Assert
        expect(() => rules.assertOtpNotExpired(otpCode, now)).not.toThrow();
    });

    it('lève OTP_EXPIRED à la date d’expiration exacte', () => {
        // Arrange
        const date = new Date('2026-12-21T12:10:00.000Z');
        const otpCode = { expiresAt: date };

        // Act & Assert
        let thrown;

        try {
            rules.assertOtpNotExpired(otpCode, date);
        } catch (error) {
            thrown = error;
        }

        expect(thrown).toBeInstanceOf(errors.AppError);
        expect(thrown.statusCode).toBe(400);
        expect(thrown.errorCode).toBe(errors.ERROR_CODES.OTP_EXPIRED);
    });

    it('lève OTP_EXPIRED si la date d’expiration est passée', () => {
        // Arrange
        const otpCode = { expiresAt: new Date('2026-12-21T11:59:59.000Z') };
        const now = new Date('2026-12-21T12:00:00.000Z');

        // Act & Assert
        expect(() => rules.assertOtpNotExpired(otpCode, now)).toThrow(errors.AppError);
    });
});
