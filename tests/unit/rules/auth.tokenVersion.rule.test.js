const rules = require('../../../src/rules');
const errors = require('../../../src/errors');

describe('rules/auth.tokenVersion.rule', () => {
    it('ne lève rien quand la version de jetons correspond', () => {
        // Act & Assert
        expect(() => rules.assertTokenVersionMatches({ id: 'user-1', tokenVersion: 2 }, 2)).not.toThrow();
    });

    it.each([
        ['utilisateur introuvable', null, 2],
        ['version de jetons différente', { id: 'user-1', tokenVersion: 3 }, 2],
    ])('lève UNAUTHORIZED pour %s', (_label, user, tokenVersion) => {
        // Act
        let thrown;

        try {
            rules.assertTokenVersionMatches(user, tokenVersion);
        } catch (error) {
            thrown = error;
        }

        // Assert
        expect(thrown).toBeInstanceOf(errors.AppError);
        expect(thrown.statusCode).toBe(401);
        expect(thrown.errorCode).toBe(errors.ERROR_CODES.UNAUTHORIZED);
    });
});
