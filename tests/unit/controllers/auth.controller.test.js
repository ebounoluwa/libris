const controllers = require('../../../src/controllers');
const services = require('../../../src/services');
const config = require('../../../src/config');
const { buildUser, buildRegisterPayload } = require('../../fixtures/users.fixture');
const { buildRes } = require('../../helpers/http.helper');

describe('controllers/auth.controller', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('répond 201 avec l’enveloppe de succès', async () => {
        // Arrange
        const user = buildUser();
        const register = jest.spyOn(services, 'registerUser').mockResolvedValue(user);
        const req = { body: buildRegisterPayload() };
        const res = buildRes();

        // Act
        await controllers.registerUser(req, res);

        // Assert
        expect(register).toHaveBeenCalledWith(req.body);
        expect(res.status).toHaveBeenCalledWith(201);
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            statusCode: 201,
            message: 'Utilisateur créé avec succès.',
            data: user,
        });
    });

    it('propage le rejet du service (Express 5)', async () => {
        // Arrange
        const error = new Error('boom');
        jest.spyOn(services, 'registerUser').mockRejectedValue(error);

        // Act
        const promise = controllers.registerUser({ body: {} }, buildRes());

        // Assert
        await expect(promise).rejects.toBe(error);
    });

    it('répond 200 avec l’utilisateur vérifié', async () => {
        // Arrange
        const user = buildUser({ emailVerified: true });
        const verifyEmail = jest.spyOn(services, 'verifyEmail').mockResolvedValue(user);
        const req = { body: { email: 'alice@example.com', code: '001234' } };
        const res = buildRes();

        // Act
        await controllers.verifyEmail(req, res);

        // Assert
        expect(verifyEmail).toHaveBeenCalledWith(req.body);
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            statusCode: 200,
            message: 'Adresse email vérifiée avec succès.',
            data: user,
        });
    });

    it('propage le rejet du service de vérification (Express 5)', async () => {
        // Arrange
        const error = new Error('boom');
        jest.spyOn(services, 'verifyEmail').mockRejectedValue(error);

        // Act
        const promise = controllers.verifyEmail({ body: {} }, buildRes());

        // Assert
        await expect(promise).rejects.toBe(error);
    });

    it('répond 200 avec un message générique pour le renvoi du code', async () => {
        // Arrange
        const resendOtp = jest.spyOn(services, 'resendOtp').mockResolvedValue(undefined);
        const req = { body: { email: 'alice@example.com' } };
        const res = buildRes();

        // Act
        await controllers.resendOtp(req, res);

        // Assert
        expect(resendOtp).toHaveBeenCalledWith(req.body);
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            statusCode: 200,
            message:
                'Si un compte non vérifié existe pour cette adresse, un nouveau code de vérification a été envoyé.',
            data: null,
        });
    });

    it('propage le rejet du service de renvoi (Express 5)', async () => {
        // Arrange
        const error = new Error('boom');
        jest.spyOn(services, 'resendOtp').mockRejectedValue(error);

        // Act
        const promise = controllers.resendOtp({ body: {} }, buildRes());

        // Assert
        await expect(promise).rejects.toBe(error);
    });

    it('pose le cookie refresh et renvoie uniquement l’access token et l’utilisateur', async () => {
        // Arrange
        const user = buildUser({ emailVerified: true });
        const session = { accessToken: 'access-jwt', refreshToken: 'refresh-jwt', user };
        const login = jest.spyOn(services, 'loginUser').mockResolvedValue(session);
        const req = { body: { email: 'alice@example.com', password: 'secret123' } };
        const res = buildRes();

        // Act
        await controllers.login(req, res);

        // Assert
        expect(login).toHaveBeenCalledWith(req.body);
        expect(res.cookie).toHaveBeenCalledWith(
            config.jwt.refreshCookieName,
            'refresh-jwt',
            expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
        );
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            statusCode: 200,
            message: 'Connexion réussie.',
            data: { accessToken: 'access-jwt', user },
        });
        expect(res.json.mock.calls[0][0].data).not.toHaveProperty('refreshToken');
    });

    it('propage le rejet du service de connexion sans poser de cookie (Express 5)', async () => {
        // Arrange
        const error = new Error('boom');
        jest.spyOn(services, 'loginUser').mockRejectedValue(error);
        const res = buildRes();

        // Act
        const promise = controllers.login({ body: {} }, res);

        // Assert
        await expect(promise).rejects.toBe(error);
        expect(res.cookie).not.toHaveBeenCalled();
    });

    it('répond 200 avec le profil courant', async () => {
        // Arrange
        const user = buildUser();
        const getCurrentUser = jest.spyOn(services, 'getCurrentUser').mockResolvedValue(user);
        const req = { user: { id: user.id } };
        const res = buildRes();

        // Act
        await controllers.getCurrentUser(req, res);

        // Assert
        expect(getCurrentUser).toHaveBeenCalledWith(user.id);
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            statusCode: 200,
            message: 'Profil récupéré avec succès.',
            data: user,
        });
    });

    it('propage le rejet du service de profil courant (Express 5)', async () => {
        // Arrange
        const error = new Error('boom');
        jest.spyOn(services, 'getCurrentUser').mockRejectedValue(error);

        // Act
        const promise = controllers.getCurrentUser({ user: { id: 'user-1' } }, buildRes());

        // Assert
        await expect(promise).rejects.toBe(error);
    });

    it('lit le cookie refresh, fait tourner la session et repose le cookie', async () => {
        // Arrange
        const user = buildUser({ emailVerified: true });
        const session = { accessToken: 'new-access', refreshToken: 'new-refresh', user };
        const refreshSession = jest.spyOn(services, 'refreshSession').mockResolvedValue(session);
        const req = { cookies: { [config.jwt.refreshCookieName]: 'old-refresh' } };
        const res = buildRes();

        // Act
        await controllers.refresh(req, res);

        // Assert
        expect(refreshSession).toHaveBeenCalledWith('old-refresh');
        expect(res.cookie).toHaveBeenCalledWith(
            config.jwt.refreshCookieName,
            'new-refresh',
            expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
        );
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            statusCode: 200,
            message: 'Session rafraîchie avec succès.',
            data: { accessToken: 'new-access', user },
        });
        expect(res.json.mock.calls[0][0].data).not.toHaveProperty('refreshToken');
    });

    it('transmet le cookie absent au service de rafraîchissement', async () => {
        // Arrange
        const error = new Error('unauthorized');
        const refreshSession = jest.spyOn(services, 'refreshSession').mockRejectedValue(error);
        const res = buildRes();

        // Act
        const promise = controllers.refresh({ cookies: {} }, res);

        // Assert
        await expect(promise).rejects.toBe(error);
        expect(refreshSession).toHaveBeenCalledWith(undefined);
        expect(res.cookie).not.toHaveBeenCalled();
    });

    it('révoque les sessions, efface le cookie refresh et répond 204', async () => {
        // Arrange
        const logoutUser = jest.spyOn(services, 'logoutUser').mockResolvedValue(undefined);
        const req = {
            headers: { authorization: 'Bearer access-jwt' },
            cookies: { [config.jwt.refreshCookieName]: 'refresh-jwt' },
        };
        const res = buildRes();

        // Act
        await controllers.logout(req, res);

        // Assert
        expect(logoutUser).toHaveBeenCalledWith({ accessToken: 'access-jwt', refreshToken: 'refresh-jwt' });
        expect(res.clearCookie).toHaveBeenCalledWith(
            config.jwt.refreshCookieName,
            expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
        );
        expect(res.status).toHaveBeenCalledWith(204);
        expect(res.end).toHaveBeenCalledWith();
    });

    it('accepte une déconnexion avec le seul cookie refresh', async () => {
        // Arrange
        const logoutUser = jest.spyOn(services, 'logoutUser').mockResolvedValue(undefined);
        const req = { headers: {}, cookies: { [config.jwt.refreshCookieName]: 'refresh-jwt' } };
        const res = buildRes();

        // Act
        await controllers.logout(req, res);

        // Assert
        expect(logoutUser).toHaveBeenCalledWith({ accessToken: null, refreshToken: 'refresh-jwt' });
    });

    it('propage le rejet de la déconnexion sans effacer le cookie (Express 5)', async () => {
        // Arrange
        const error = new Error('unauthorized');
        jest.spyOn(services, 'logoutUser').mockRejectedValue(error);
        const res = buildRes();

        // Act
        const promise = controllers.logout({ headers: {}, cookies: {} }, res);

        // Assert
        await expect(promise).rejects.toBe(error);
        expect(res.clearCookie).not.toHaveBeenCalled();
    });
});
