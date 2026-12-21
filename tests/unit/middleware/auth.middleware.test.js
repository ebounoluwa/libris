const middlewares = require('../../../src/middlewares');
const helpers = require('../../../src/helpers');
const errors = require('../../../src/errors');

describe('middlewares/auth.middleware', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('authenticate', () => {
        const user = {
            id: 'user-1',
            name: 'Alice',
            email: 'alice@example.com',
            role: 'LIBRARIAN',
            emailVerified: true,
            passwordHash: 'hash',
            tokenVersion: 2,
        };

        it('vérifie le Bearer token et attache l’utilisateur courant', async () => {
            // Arrange
            const resolve = jest.spyOn(helpers, 'resolveUserFromAccessToken').mockResolvedValue(user);
            const req = { headers: { authorization: 'Bearer access-jwt' } };
            const next = jest.fn();

            // Act
            await middlewares.authenticate(req, {}, next);

            // Assert
            expect(resolve).toHaveBeenCalledWith('access-jwt');
            expect(req.user).toEqual({
                id: 'user-1',
                email: 'alice@example.com',
                role: 'LIBRARIAN',
                tokenVersion: 2,
            });
            expect(req.user).not.toHaveProperty('passwordHash');
            expect(next).toHaveBeenCalledWith();
        });

        it('transmet UNAUTHORIZED quand l’en-tête Authorization est absent', async () => {
            // Arrange
            const resolve = jest.spyOn(helpers, 'resolveUserFromAccessToken');
            const req = { headers: {} };
            const next = jest.fn();

            // Act
            await middlewares.authenticate(req, {}, next);

            // Assert
            const error = next.mock.calls[0][0];
            expect(error).toBeInstanceOf(errors.AppError);
            expect(error.statusCode).toBe(401);
            expect(error.errorCode).toBe(errors.ERROR_CODES.UNAUTHORIZED);
            expect(req.user).toBeUndefined();
            expect(resolve).not.toHaveBeenCalled();
        });

        it('transmet l’erreur du helper pour un jeton invalide ou révoqué', async () => {
            // Arrange
            const unauthorized = errors.unauthorizedError();
            jest.spyOn(helpers, 'resolveUserFromAccessToken').mockRejectedValue(unauthorized);
            const req = { headers: { authorization: 'Bearer bad' } };
            const next = jest.fn();

            // Act
            await middlewares.authenticate(req, {}, next);

            // Assert
            expect(next).toHaveBeenCalledWith(unauthorized);
            expect(req.user).toBeUndefined();
        });
    });

    describe('authorize', () => {
        it('laisse passer un rôle autorisé', () => {
            // Arrange
            const req = { user: { role: 'ADMIN' } };
            const next = jest.fn();

            // Act
            middlewares.authorize('ADMIN', 'LIBRARIAN')(req, {}, next);

            // Assert
            expect(next).toHaveBeenCalledWith();
        });

        it('transmet FORBIDDEN pour un rôle non autorisé', () => {
            // Arrange
            const req = { user: { role: 'LIBRARIAN' } };
            const next = jest.fn();

            // Act
            middlewares.authorize('ADMIN')(req, {}, next);

            // Assert
            const error = next.mock.calls[0][0];
            expect(error).toBeInstanceOf(errors.AppError);
            expect(error.statusCode).toBe(403);
            expect(error.errorCode).toBe(errors.ERROR_CODES.FORBIDDEN);
        });

        it('transmet UNAUTHORIZED si authenticate n’a pas attaché d’utilisateur', () => {
            // Arrange
            const req = {};
            const next = jest.fn();

            // Act
            middlewares.authorize('ADMIN')(req, {}, next);

            // Assert
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(401);
            expect(error.errorCode).toBe(errors.ERROR_CODES.UNAUTHORIZED);
        });
    });
});
