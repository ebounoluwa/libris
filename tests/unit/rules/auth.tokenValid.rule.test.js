const rules = require('../../../src/rules');
const errors = require('../../../src/errors');

describe('rules/auth.tokenValid.rule', () => {
    it('ne lève rien pour un payload de jeton valide', () => {
        // Act & Assert
        expect(() => rules.assertTokenValid({ userId: 'user-1', tokenVersion: 0 })).not.toThrow();
    });

    it('lève UNAUTHORIZED sans payload de jeton valide', () => {
        // Act
        let thrown;

        try {
            rules.assertTokenValid(null);
        } catch (error) {
            thrown = error;
        }

        // Assert
        expect(thrown).toBeInstanceOf(errors.AppError);
        expect(thrown.statusCode).toBe(401);
        expect(thrown.errorCode).toBe(errors.ERROR_CODES.UNAUTHORIZED);
    });
});
