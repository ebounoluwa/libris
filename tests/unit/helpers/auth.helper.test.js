const helpers = require('../../../src/helpers');
const repositories = require('../../../src/repositories');
const utils = require('../../../src/utils');
const builders = require('../../../src/builders');
const views = require('../../../src/views');
const errors = require('../../../src/errors');
const config = require('../../../src/config');
const { buildRegisterPayload } = require('../../fixtures/users.fixture');

describe('helpers/auth.helper', () => {
    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('prépare le payload quand l’email est libre', async () => {
        // Arrange
        const data = buildRegisterPayload();
        const hashedPayload = {
            name: data.name,
            email: data.email,
            passwordHash: 'hashed',
        };
        const find = jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue(null);
        const hash = jest.spyOn(utils, 'hash').mockResolvedValue('hashed');
        const build = jest.spyOn(builders, 'buildUserCreatePayload').mockReturnValue(hashedPayload);

        // Act
        const result = await helpers.prepareRegistration(data);

        // Assert
        expect(find).toHaveBeenCalledWith(data.email, views.USER_PUBLIC_VIEW);
        expect(hash).toHaveBeenCalledWith(data.password);
        expect(build).toHaveBeenCalledWith({
            name: data.name,
            email: data.email,
            passwordHash: 'hashed',
        });
        expect(result).toEqual(hashedPayload);
    });

    it('lève une erreur si l’email existe sans hacher le mot de passe', async () => {
        // Arrange
        const data = buildRegisterPayload();
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue({
            id: 'existing',
        });
        const hash = jest.spyOn(utils, 'hash');

        // Act
        const promise = helpers.prepareRegistration(data);

        // Assert
        await expect(promise).rejects.toBeInstanceOf(errors.AppError);
        expect(hash).not.toHaveBeenCalled();
    });

    it('génère, hache et persiste un code de vérification email', async () => {
        // Arrange
        jest.useFakeTimers().setSystemTime(new Date('2026-12-17T12:00:00.000Z'));
        const user = { id: 'user-1' };
        const expiresAt = new Date('2026-12-17T12:10:00.000Z');
        const payload = {
            userId: 'user-1',
            codeHash: 'otp-hash',
            purpose: 'EMAIL_VERIFICATION',
            expiresAt,
        };
        const generate = jest.spyOn(utils, 'generateOtpCode').mockReturnValue('001234');
        const hash = jest.spyOn(utils, 'hashOtpCode').mockResolvedValue('otp-hash');
        const build = jest.spyOn(builders, 'buildOtpCodeCreatePayload').mockReturnValue(payload);
        const create = jest.spyOn(repositories, 'createOtpCode').mockResolvedValue({ id: 'otp-1' });

        // Act
        const result = await helpers.createEmailVerificationCode({ user });

        // Assert
        expect(generate).toHaveBeenCalledWith(config.otp.codeLength);
        expect(hash).toHaveBeenCalledWith('001234');
        expect(build).toHaveBeenCalledWith({
            userId: 'user-1',
            codeHash: 'otp-hash',
            purpose: 'EMAIL_VERIFICATION',
            expiresAt,
        });
        expect(create).toHaveBeenCalledWith(payload);
        expect(result).toEqual({
            code: '001234',
            expiresInMinutes: config.otp.ttlMinutes,
        });
    });
});

describe('helpers/auth.helper — vérification d’email', () => {
    const fixedNow = new Date('2026-12-21T12:00:00.000Z');
    const buildOtpCode = (overrides = {}) => ({
        id: 'otp-1',
        codeHash: 'otp-hash',
        attempts: 0,
        consumedAt: null,
        expiresAt: new Date('2026-12-21T12:10:00.000Z'),
        ...overrides,
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('valide le code et prépare la consommation du code et la vérification', async () => {
        // Arrange
        jest.useFakeTimers().setSystemTime(fixedNow);
        const data = { email: 'alice@example.com', code: '001234' };
        const user = { id: 'user-1', email: data.email, emailVerified: false };
        const otpCode = buildOtpCode();
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue(user);
        const findOtp = jest.spyOn(repositories, 'findLatestActiveOtpCode').mockResolvedValue(otpCode);
        const verify = jest.spyOn(utils, 'verifyOtpCode').mockResolvedValue(true);
        const increment = jest.spyOn(repositories, 'incrementOtpAttempts');

        // Act
        const result = await helpers.prepareEmailVerification(data);

        // Assert
        expect(findOtp).toHaveBeenCalledWith('user-1', 'EMAIL_VERIFICATION');
        expect(verify).toHaveBeenCalledWith('001234', 'otp-hash');
        expect(increment).not.toHaveBeenCalled();
        expect(result).toEqual({ otpCodeId: 'otp-1', userId: 'user-1', consumedAt: fixedNow });
    });

    it('lève INVALID_OTP si l’email est inconnu sans chercher de code', async () => {
        // Arrange
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue(null);
        const findOtp = jest.spyOn(repositories, 'findLatestActiveOtpCode');

        // Act
        const promise = helpers.prepareEmailVerification({ email: 'unknown@example.com', code: '001234' });

        // Assert
        await expect(promise).rejects.toMatchObject({
            statusCode: 400,
            errorCode: errors.ERROR_CODES.INVALID_OTP,
        });
        expect(findOtp).not.toHaveBeenCalled();
    });

    it('lève INVALID_OTP si aucun code actif n’existe', async () => {
        // Arrange
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue({ id: 'user-1' });
        jest.spyOn(repositories, 'findLatestActiveOtpCode').mockResolvedValue(null);
        const verify = jest.spyOn(utils, 'verifyOtpCode');

        // Act
        const promise = helpers.prepareEmailVerification({ email: 'alice@example.com', code: '001234' });

        // Assert
        await expect(promise).rejects.toMatchObject({ errorCode: errors.ERROR_CODES.INVALID_OTP });
        expect(verify).not.toHaveBeenCalled();
    });

    it('lève OTP_MAX_ATTEMPTS_REACHED si le code n’a plus de tentative', async () => {
        // Arrange
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue({ id: 'user-1' });
        jest.spyOn(repositories, 'findLatestActiveOtpCode').mockResolvedValue(
            buildOtpCode({ attempts: config.otp.maxAttempts }),
        );
        const verify = jest.spyOn(utils, 'verifyOtpCode');

        // Act
        const promise = helpers.prepareEmailVerification({ email: 'alice@example.com', code: '001234' });

        // Assert
        await expect(promise).rejects.toMatchObject({
            statusCode: 429,
            errorCode: errors.ERROR_CODES.OTP_MAX_ATTEMPTS_REACHED,
        });
        expect(verify).not.toHaveBeenCalled();
    });

    it('lève OTP_EXPIRED si le code est expiré sans vérifier le hash', async () => {
        // Arrange
        jest.useFakeTimers().setSystemTime(fixedNow);
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue({ id: 'user-1' });
        jest.spyOn(repositories, 'findLatestActiveOtpCode').mockResolvedValue(
            buildOtpCode({ expiresAt: new Date('2026-12-21T11:59:59.000Z') }),
        );
        const verify = jest.spyOn(utils, 'verifyOtpCode');

        // Act
        const promise = helpers.prepareEmailVerification({ email: 'alice@example.com', code: '001234' });

        // Assert
        await expect(promise).rejects.toMatchObject({
            statusCode: 400,
            errorCode: errors.ERROR_CODES.OTP_EXPIRED,
        });
        expect(verify).not.toHaveBeenCalled();
    });

    it('incrémente les tentatives et lève INVALID_OTP pour un mauvais code', async () => {
        // Arrange
        jest.useFakeTimers().setSystemTime(fixedNow);
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue({ id: 'user-1' });
        jest.spyOn(repositories, 'findLatestActiveOtpCode').mockResolvedValue(buildOtpCode({ attempts: 1 }));
        jest.spyOn(utils, 'verifyOtpCode').mockResolvedValue(false);
        const increment = jest.spyOn(repositories, 'incrementOtpAttempts').mockResolvedValue(2);

        // Act
        const promise = helpers.prepareEmailVerification({ email: 'alice@example.com', code: '999999' });

        // Assert
        await expect(promise).rejects.toMatchObject({ errorCode: errors.ERROR_CODES.INVALID_OTP });
        expect(increment).toHaveBeenCalledWith('otp-1');
    });

    it('incrémente les tentatives et lève OTP_MAX_ATTEMPTS_REACHED sur la dernière tentative', async () => {
        // Arrange
        jest.useFakeTimers().setSystemTime(fixedNow);
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue({ id: 'user-1' });
        jest.spyOn(repositories, 'findLatestActiveOtpCode').mockResolvedValue(
            buildOtpCode({ attempts: config.otp.maxAttempts - 1 }),
        );
        jest.spyOn(utils, 'verifyOtpCode').mockResolvedValue(false);
        jest.spyOn(repositories, 'incrementOtpAttempts').mockResolvedValue(config.otp.maxAttempts);

        // Act
        const promise = helpers.prepareEmailVerification({ email: 'alice@example.com', code: '999999' });

        // Assert
        await expect(promise).rejects.toMatchObject({
            statusCode: 429,
            errorCode: errors.ERROR_CODES.OTP_MAX_ATTEMPTS_REACHED,
        });
    });
});

describe('helpers/auth.helper — renvoi du code de vérification', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('invalide les anciens codes et en régénère un pour un compte non vérifié', async () => {
        // Arrange
        const user = { id: 'user-1', email: 'alice@example.com', emailVerified: false };
        const otpPayload = {
            userId: 'user-1',
            codeHash: 'otp-hash',
            purpose: 'EMAIL_VERIFICATION',
            expiresAt: new Date('2026-12-21T12:10:00.000Z'),
        };
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue(user);
        const invalidate = jest.spyOn(repositories, 'invalidateOtpCodes').mockResolvedValue({ count: 1 });
        jest.spyOn(utils, 'generateOtpCode').mockReturnValue('654321');
        jest.spyOn(utils, 'hashOtpCode').mockResolvedValue('otp-hash');
        jest.spyOn(builders, 'buildOtpCodeCreatePayload').mockReturnValue(otpPayload);
        const create = jest.spyOn(repositories, 'createOtpCode').mockResolvedValue({ id: 'otp-2' });

        // Act
        const result = await helpers.recreateEmailVerificationCode({ email: user.email });

        // Assert
        expect(invalidate).toHaveBeenCalledWith('user-1', 'EMAIL_VERIFICATION', expect.any(Date));
        expect(create).toHaveBeenCalledWith(otpPayload);
        expect(invalidate.mock.invocationCallOrder[0]).toBeLessThan(create.mock.invocationCallOrder[0]);
        expect(result).toEqual({ user, code: '654321', expiresInMinutes: config.otp.ttlMinutes });
    });

    it('renvoie null sans rien faire pour un email inconnu', async () => {
        // Arrange
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue(null);
        const invalidate = jest.spyOn(repositories, 'invalidateOtpCodes');
        const createCode = jest.spyOn(repositories, 'createOtpCode');

        // Act
        const result = await helpers.recreateEmailVerificationCode({ email: 'unknown@example.com' });

        // Assert
        expect(result).toBeNull();
        expect(invalidate).not.toHaveBeenCalled();
        expect(createCode).not.toHaveBeenCalled();
    });

    it('renvoie null sans rien faire pour un compte déjà vérifié', async () => {
        // Arrange
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue({
            id: 'user-1',
            email: 'alice@example.com',
            emailVerified: true,
        });
        const invalidate = jest.spyOn(repositories, 'invalidateOtpCodes');
        const createCode = jest.spyOn(repositories, 'createOtpCode');

        // Act
        const result = await helpers.recreateEmailVerificationCode({ email: 'alice@example.com' });

        // Assert
        expect(result).toBeNull();
        expect(invalidate).not.toHaveBeenCalled();
        expect(createCode).not.toHaveBeenCalled();
    });
});

describe('helpers/auth.helper — session et connexion', () => {
    const authUser = () => ({
        id: 'user-1',
        name: 'Alice',
        email: 'alice@example.com',
        role: 'LIBRARIAN',
        emailVerified: true,
        createdAt: new Date('2026-12-21T12:00:00.000Z'),
        updatedAt: new Date('2026-12-21T12:00:00.000Z'),
        passwordHash: 'hash',
        tokenVersion: 0,
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('extrait le jeton Bearer d’un en-tête Authorization', () => {
        // Act & Assert
        expect(helpers.extractBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi');
        expect(helpers.extractBearerToken('bearer abc')).toBe('abc');
    });

    it.each([undefined, null, '', 'Basic abc', 'Bearer', 'Bearer   '])(
        'renvoie null pour un en-tête Authorization invalide (%p)',
        (authorization) => {
            // Act & Assert
            expect(helpers.extractBearerToken(authorization)).toBeNull();
        },
    );

    it('prépare la connexion d’un utilisateur vérifié', async () => {
        // Arrange
        const user = authUser();
        const find = jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue(user);
        const verify = jest.spyOn(utils, 'verifyPassword').mockResolvedValue(true);

        // Act
        const result = await helpers.prepareLogin({ email: user.email, password: 'secret123' });

        // Assert
        expect(find).toHaveBeenCalledWith(user.email, views.USER_AUTH_VIEW);
        expect(verify).toHaveBeenCalledWith('secret123', 'hash');
        expect(result).toBe(user);
    });

    it('lève INVALID_CREDENTIALS pour un email inconnu', async () => {
        // Arrange
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue(null);
        const verify = jest.spyOn(utils, 'verifyPassword');

        // Act
        const promise = helpers.prepareLogin({ email: 'unknown@example.com', password: 'secret123' });

        // Assert
        await expect(promise).rejects.toMatchObject({
            statusCode: 401,
            errorCode: errors.ERROR_CODES.INVALID_CREDENTIALS,
            message: 'Email ou mot de passe incorrect.',
        });
        expect(verify).not.toHaveBeenCalled();
    });

    it('lève INVALID_CREDENTIALS pour un mot de passe incorrect', async () => {
        // Arrange
        const user = authUser();
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue(user);
        jest.spyOn(utils, 'verifyPassword').mockResolvedValue(false);

        // Act
        const promise = helpers.prepareLogin({ email: user.email, password: 'mauvais' });

        // Assert
        await expect(promise).rejects.toMatchObject({
            statusCode: 401,
            errorCode: errors.ERROR_CODES.INVALID_CREDENTIALS,
            message: 'Email ou mot de passe incorrect.',
        });
    });

    it('lève EMAIL_NOT_VERIFIED pour un compte non vérifié au mot de passe valide', async () => {
        // Arrange
        const user = authUser();
        user.emailVerified = false;
        jest.spyOn(repositories, 'findUserByEmail').mockResolvedValue(user);
        jest.spyOn(utils, 'verifyPassword').mockResolvedValue(true);

        // Act
        const promise = helpers.prepareLogin({ email: user.email, password: 'secret123' });

        // Assert
        await expect(promise).rejects.toMatchObject({
            statusCode: 403,
            errorCode: errors.ERROR_CODES.EMAIL_NOT_VERIFIED,
        });
    });

    it('émet une session sans exposer le hash ni la version de jetons', () => {
        // Arrange
        const user = authUser();
        const tokens = { accessToken: 'access-jwt', refreshToken: 'refresh-jwt' };
        const generate = jest.spyOn(utils, 'generateAuthTokens').mockReturnValue(tokens);

        // Act
        const session = helpers.issueSession(user);

        // Assert
        expect(generate).toHaveBeenCalledWith(user);
        expect(session.accessToken).toBe('access-jwt');
        expect(session.refreshToken).toBe('refresh-jwt');
        expect(session.user).toMatchObject({ id: 'user-1', email: user.email, role: 'LIBRARIAN' });
        expect(session.user).not.toHaveProperty('passwordHash');
        expect(session.user).not.toHaveProperty('tokenVersion');
    });

    it('résout l’utilisateur depuis un access token valide', async () => {
        // Arrange
        const user = authUser();
        jest.spyOn(utils, 'verifyAccessToken').mockReturnValue({ userId: user.id, tokenVersion: 0, type: 'access' });
        const find = jest.spyOn(repositories, 'findUserById').mockResolvedValue(user);

        // Act
        const result = await helpers.resolveUserFromAccessToken('access-jwt');

        // Assert
        expect(find).toHaveBeenCalledWith(user.id, views.USER_AUTH_VIEW);
        expect(result).toBe(user);
    });

    it('lève UNAUTHORIZED si l’access token est absent ou invalide', async () => {
        // Arrange
        jest.spyOn(utils, 'verifyAccessToken').mockImplementation(() => {
            throw new Error('invalid');
        });

        // Act & Assert
        await expect(helpers.resolveUserFromAccessToken(null)).rejects.toMatchObject({
            statusCode: 401,
            errorCode: errors.ERROR_CODES.UNAUTHORIZED,
        });
        await expect(helpers.resolveUserFromAccessToken('bad')).rejects.toMatchObject({
            statusCode: 401,
            errorCode: errors.ERROR_CODES.UNAUTHORIZED,
        });
    });

    it('lève UNAUTHORIZED si la version de jetons ne correspond plus', async () => {
        // Arrange
        jest.spyOn(utils, 'verifyAccessToken').mockReturnValue({ userId: 'user-1', tokenVersion: 0, type: 'access' });
        jest.spyOn(repositories, 'findUserById').mockResolvedValue({ ...authUser(), tokenVersion: 1 });

        // Act & Assert
        await expect(helpers.resolveUserFromAccessToken('access-jwt')).rejects.toMatchObject({
            statusCode: 401,
            errorCode: errors.ERROR_CODES.UNAUTHORIZED,
        });
    });

    it('résout l’utilisateur depuis un refresh token valide', async () => {
        // Arrange
        const user = authUser();
        jest.spyOn(utils, 'verifyRefreshToken').mockReturnValue({ userId: user.id, tokenVersion: 0, type: 'refresh' });
        const find = jest.spyOn(repositories, 'findUserById').mockResolvedValue(user);

        // Act
        const result = await helpers.resolveUserFromRefreshToken('refresh-jwt');

        // Assert
        expect(find).toHaveBeenCalledWith(user.id, views.USER_AUTH_VIEW);
        expect(result).toBe(user);
    });

    it('lève UNAUTHORIZED si l’utilisateur du refresh token est introuvable', async () => {
        // Arrange
        jest.spyOn(utils, 'verifyRefreshToken').mockReturnValue({ userId: 'user-1', tokenVersion: 0, type: 'refresh' });
        jest.spyOn(repositories, 'findUserById').mockResolvedValue(null);

        // Act & Assert
        await expect(helpers.resolveUserFromRefreshToken('refresh-jwt')).rejects.toMatchObject({
            statusCode: 401,
            errorCode: errors.ERROR_CODES.UNAUTHORIZED,
        });
    });

    it('résout l’utilisateur de déconnexion depuis un access token valide', async () => {
        // Arrange
        const user = authUser();
        jest.spyOn(utils, 'verifyAccessToken').mockReturnValue({ userId: user.id, tokenVersion: 0, type: 'access' });
        const verifyRefresh = jest.spyOn(utils, 'verifyRefreshToken');
        jest.spyOn(repositories, 'findUserById').mockResolvedValue(user);

        // Act
        const result = await helpers.resolveLogoutUser({ accessToken: 'access-jwt', refreshToken: 'refresh-jwt' });

        // Assert
        expect(verifyRefresh).not.toHaveBeenCalled();
        expect(result).toBe(user);
    });

    it('résout l’utilisateur de déconnexion depuis le cookie quand l’access token est invalide', async () => {
        // Arrange
        const user = authUser();
        jest.spyOn(utils, 'verifyAccessToken').mockImplementation(() => {
            throw new Error('invalid');
        });
        jest.spyOn(utils, 'verifyRefreshToken').mockReturnValue({ userId: user.id, tokenVersion: 0, type: 'refresh' });
        jest.spyOn(repositories, 'findUserById').mockResolvedValue(user);

        // Act
        const result = await helpers.resolveLogoutUser({ accessToken: 'bad', refreshToken: 'refresh-jwt' });

        // Assert
        expect(result).toBe(user);
    });

    it('lève UNAUTHORIZED quand aucun jeton de déconnexion n’est valide', async () => {
        // Arrange
        jest.spyOn(utils, 'verifyAccessToken').mockImplementation(() => {
            throw new Error('invalid');
        });
        jest.spyOn(utils, 'verifyRefreshToken').mockImplementation(() => {
            throw new Error('invalid');
        });

        // Act & Assert
        await expect(helpers.resolveLogoutUser({ accessToken: 'bad', refreshToken: 'bad' })).rejects.toMatchObject({
            statusCode: 401,
            errorCode: errors.ERROR_CODES.UNAUTHORIZED,
        });
    });

    it('propage une erreur technique inattendue pendant la déconnexion', async () => {
        // Arrange
        const error = new Error('db down');
        jest.spyOn(utils, 'verifyAccessToken').mockReturnValue({ userId: 'user-1', tokenVersion: 0, type: 'access' });
        jest.spyOn(repositories, 'findUserById').mockRejectedValue(error);

        // Act & Assert
        await expect(helpers.resolveLogoutUser({ accessToken: 'access-jwt' })).rejects.toBe(error);
    });
});
