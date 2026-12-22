const rules = require('../../../src/rules');
const utils = require('../../../src/utils');
const errors = require('../../../src/errors');

describe('rules/auth.credentialsValid.rule', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('ne lève rien pour un utilisateur et un mot de passe valides', async () => {
        // Arrange
        jest.spyOn(utils, 'verifyPassword').mockResolvedValue(true);

        // Act & Assert
        await expect(rules.assertCredentialsValid({ id: 'user-1', passwordHash: 'hash' }, 'secret123')).resolves.toBe(
            undefined,
        );
    });

    it('lève INVALID_CREDENTIALS pour un email inconnu sans vérifier de mot de passe', async () => {
        // Arrange
        const verify = jest.spyOn(utils, 'verifyPassword');

        // Act & Assert
        await expect(rules.assertCredentialsValid(null, 'secret123')).rejects.toMatchObject({
            statusCode: 401,
            errorCode: errors.ERROR_CODES.INVALID_CREDENTIALS,
            message: 'Email ou mot de passe incorrect.',
        });
        expect(verify).not.toHaveBeenCalled();
    });

    it('lève INVALID_CREDENTIALS pour un mot de passe incorrect', async () => {
        // Arrange
        jest.spyOn(utils, 'verifyPassword').mockResolvedValue(false);

        // Act & Assert
        await expect(
            rules.assertCredentialsValid({ id: 'user-1', passwordHash: 'hash' }, 'mauvais'),
        ).rejects.toMatchObject({
            statusCode: 401,
            errorCode: errors.ERROR_CODES.INVALID_CREDENTIALS,
            message: 'Email ou mot de passe incorrect.',
        });
    });
});
