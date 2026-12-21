const rules = require('../../../src/rules');
const errors = require('../../../src/errors');

describe('rules/auth.credentialsValid.rule', () => {
    it('ne lève rien pour des identifiants valides', () => {
        // Act & Assert
        expect(() => rules.assertCredentialsValid({ id: 'user-1' }, true)).not.toThrow();
    });

    it.each([
        ['utilisateur inconnu', null, false],
        ['mot de passe incorrect', { id: 'user-1' }, false],
    ])('lève INVALID_CREDENTIALS pour %s', (_label, user, isPasswordValid) => {
        // Act
        let thrown;

        try {
            rules.assertCredentialsValid(user, isPasswordValid);
        } catch (error) {
            thrown = error;
        }

        // Assert
        expect(thrown).toBeInstanceOf(errors.AppError);
        expect(thrown.statusCode).toBe(401);
        expect(thrown.errorCode).toBe(errors.ERROR_CODES.INVALID_CREDENTIALS);
        expect(thrown.message).toBe('Email ou mot de passe incorrect.');
    });
});
