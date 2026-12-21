const rules = require('../../../src/rules');
const errors = require('../../../src/errors');

describe('rules/auth.emailVerified.rule', () => {
    it('ne lève rien pour un utilisateur vérifié', () => {
        // Act & Assert
        expect(() => rules.assertEmailVerified({ emailVerified: true })).not.toThrow();
    });

    it('lève EMAIL_NOT_VERIFIED pour un utilisateur non vérifié', () => {
        // Act
        let thrown;

        try {
            rules.assertEmailVerified({ emailVerified: false });
        } catch (error) {
            thrown = error;
        }

        // Assert
        expect(thrown).toBeInstanceOf(errors.AppError);
        expect(thrown.statusCode).toBe(403);
        expect(thrown.errorCode).toBe(errors.ERROR_CODES.EMAIL_NOT_VERIFIED);
    });

    it('lève EMAIL_NOT_VERIFIED en l’absence d’utilisateur', () => {
        // Act & Assert
        expect(() => rules.assertEmailVerified(null)).toThrow(
            expect.objectContaining({ errorCode: errors.ERROR_CODES.EMAIL_NOT_VERIFIED }),
        );
    });
});
