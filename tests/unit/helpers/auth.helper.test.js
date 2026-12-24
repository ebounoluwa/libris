const helpers = require("../../../src/helpers");
const repositories = require("../../../src/repositories");
const utils = require("../../../src/utils");
const rules = require("../../../src/rules");
const builders = require("../../../src/builders");
const views = require("../../../src/views");
const errors = require("../../../src/errors");
const { ROLE, OTP_PURPOSE } = require("../../../src/constants");
const config = require("../../../src/config");
const { buildRegisterPayload } = require("../../fixtures/users.fixture");

describe("helpers/auth.helper", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("prépare le payload quand l’email est libre", async () => {
    // Arrange
    const data = buildRegisterPayload();
    const hashedPayload = {
      name: data.name,
      email: data.email,
      passwordHash: "hashed",
    };
    const find = jest
      .spyOn(repositories, "findUserByEmail")
      .mockResolvedValue(null);
    const hash = jest.spyOn(utils, "hashPassword").mockResolvedValue("hashed");
    const build = jest
      .spyOn(builders, "buildUserCreatePayload")
      .mockReturnValue(hashedPayload);

    // Act
    const result = await helpers.prepareRegistration(data);

    // Assert
    expect(find).toHaveBeenCalledWith(data.email, views.USER_PUBLIC_VIEW);
    expect(hash).toHaveBeenCalledWith(data.password);
    expect(build).toHaveBeenCalledWith({
      name: data.name,
      email: data.email,
      passwordHash: "hashed",
    });
    expect(result).toEqual(hashedPayload);
  });

  it("lève une erreur si l’email existe sans hacher le mot de passe", async () => {
    // Arrange
    const data = buildRegisterPayload();
    jest.spyOn(repositories, "findUserByEmail").mockResolvedValue({
      id: "existing",
    });
    const hash = jest.spyOn(utils, "hashPassword");

    // Act
    const promise = helpers.prepareRegistration(data);

    // Assert
    await expect(promise).rejects.toBeInstanceOf(errors.AppError);
    expect(hash).not.toHaveBeenCalled();
  });

  it("génère, hache et persiste un code de vérification email", async () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(new Date("2026-12-17T12:00:00.000Z"));
    const user = { id: "user-1" };
    const expiresAt = new Date("2026-12-17T12:10:00.000Z");
    const payload = {
      userId: "user-1",
      codeHash: "otp-hash",
      purpose: OTP_PURPOSE.EMAIL_VERIFICATION,
      expiresAt,
    };
    const generate = jest
      .spyOn(utils, "generateOtpCode")
      .mockReturnValue("001234");
    const hash = jest.spyOn(utils, "hashOtpCode").mockResolvedValue("otp-hash");
    const build = jest
      .spyOn(builders, "buildOtpCodeCreatePayload")
      .mockReturnValue(payload);
    const create = jest
      .spyOn(repositories, "createOtpCode")
      .mockResolvedValue({ id: "otp-1" });

    // Act
    const result = await helpers.createEmailVerificationCode({ user });

    // Assert
    expect(generate).toHaveBeenCalledWith(config.otp.codeLength);
    expect(hash).toHaveBeenCalledWith("001234");
    expect(build).toHaveBeenCalledWith({
      userId: "user-1",
      codeHash: "otp-hash",
      purpose: OTP_PURPOSE.EMAIL_VERIFICATION,
      expiresAt,
    });
    expect(create).toHaveBeenCalledWith(payload);
    expect(result).toEqual({
      code: "001234",
      expiresInMinutes: config.otp.ttlMinutes,
    });
  });
});

describe("helpers/auth.helper — changement de mot de passe", () => {
  const currentPassword = "Secret123!";
  const newPassword = "Nouveau123!";

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("vérifie le mot de passe actuel, hache le nouveau et assemble le payload", async () => {
    // Arrange
    const user = {
      id: "user-1",
      email: "alice@example.com",
      passwordHash: "old-hash",
      tokenVersion: 0,
    };
    const payload = {
      userId: "user-1",
      passwordHash: "new-hash",
      revokedAt: expect.any(Date),
    };
    const find = jest
      .spyOn(repositories, "findUserById")
      .mockResolvedValue(user);
    const exists = jest.spyOn(rules, "ensureUserExists");
    const current = jest
      .spyOn(rules, "ensureCurrentPasswordMatches")
      .mockResolvedValue(undefined);
    const changed = jest.spyOn(rules, "ensurePasswordChanged");
    const hash = jest
      .spyOn(utils, "hashPassword")
      .mockResolvedValue("new-hash");
    const build = jest
      .spyOn(builders, "buildPasswordChangePayload")
      .mockReturnValue(payload);

    // Act
    const result = await helpers.preparePasswordChange({
      userId: user.id,
      currentPassword,
      newPassword,
    });

    // Assert
    expect(find).toHaveBeenCalledWith("user-1", views.USER_AUTH_VIEW);
    expect(exists).toHaveBeenCalledWith(user);
    expect(current).toHaveBeenCalledWith(user, currentPassword);
    expect(changed).toHaveBeenCalledWith(currentPassword, newPassword);
    expect(hash).toHaveBeenCalledWith(newPassword);
    expect(build).toHaveBeenCalledWith({
      userId: user.id,
      passwordHash: "new-hash",
      revokedAt: expect.any(Date),
    });
    expect(find.mock.invocationCallOrder[0]).toBeLessThan(
      current.mock.invocationCallOrder[0],
    );
    expect(current.mock.invocationCallOrder[0]).toBeLessThan(
      changed.mock.invocationCallOrder[0],
    );
    expect(changed.mock.invocationCallOrder[0]).toBeLessThan(
      hash.mock.invocationCallOrder[0],
    );
    expect(result).toBe(payload);
  });

  it("refuse un mot de passe actuel incorrect sans hacher le nouveau", async () => {
    // Arrange
    jest.spyOn(repositories, "findUserById").mockResolvedValue({
      id: "user-1",
      passwordHash: "old-hash",
    });
    const error = errors.invalidCurrentPasswordError();
    jest.spyOn(rules, "ensureCurrentPasswordMatches").mockRejectedValue(error);
    const hash = jest.spyOn(utils, "hashPassword");

    // Act
    const promise = helpers.preparePasswordChange({
      userId: "user-1",
      currentPassword,
      newPassword,
    });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(hash).not.toHaveBeenCalled();
  });

  it("refuse un nouveau mot de passe identique sans hacher", async () => {
    // Arrange
    jest.spyOn(repositories, "findUserById").mockResolvedValue({
      id: "user-1",
      passwordHash: "old-hash",
    });
    jest.spyOn(rules, "ensureCurrentPasswordMatches").mockResolvedValue();
    const error = errors.passwordUnchangedError();
    jest.spyOn(rules, "ensurePasswordChanged").mockImplementation(() => {
      throw error;
    });
    const hash = jest.spyOn(utils, "hashPassword");

    // Act
    const promise = helpers.preparePasswordChange({
      userId: "user-1",
      currentPassword,
      newPassword: currentPassword,
    });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(hash).not.toHaveBeenCalled();
  });
});

describe("helpers/auth.helper — vérification d’email", () => {
  const fixedNow = new Date("2026-12-21T12:00:00.000Z");
  const buildOtpCode = (overrides = {}) => ({
    id: "otp-1",
    codeHash: "otp-hash",
    attempts: 0,
    consumedAt: null,
    expiresAt: new Date("2026-12-21T12:10:00.000Z"),
    ...overrides,
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("valide le code et prépare la consommation du code et la vérification", async () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(fixedNow);
    const data = { email: "alice@example.com", code: "001234" };
    const user = { id: "user-1", email: data.email, emailVerified: false };
    const otpCode = buildOtpCode();
    jest.spyOn(repositories, "findUserByEmail").mockResolvedValue(user);
    const findOtp = jest
      .spyOn(repositories, "findLatestActiveOtpCode")
      .mockResolvedValue(otpCode);
    const verify = jest.spyOn(utils, "verifyOtpCode").mockResolvedValue(true);
    const increment = jest.spyOn(repositories, "incrementOtpAttempts");

    // Act
    const result = await helpers.prepareEmailVerification(data);

    // Assert
    expect(findOtp).toHaveBeenCalledWith(
      "user-1",
      OTP_PURPOSE.EMAIL_VERIFICATION,
    );
    expect(verify).toHaveBeenCalledWith("001234", "otp-hash");
    expect(increment).not.toHaveBeenCalled();
    expect(result).toEqual({
      otpCodeId: "otp-1",
      userId: "user-1",
      consumedAt: fixedNow,
    });
  });

  it("lève UNAUTHORIZED si l’email est inconnu sans chercher de code", async () => {
    // Arrange
    jest.spyOn(repositories, "findUserByEmail").mockResolvedValue(null);
    const findOtp = jest.spyOn(repositories, "findLatestActiveOtpCode");

    // Act
    const promise = helpers.prepareEmailVerification({
      email: "unknown@example.com",
      code: "001234",
    });

    // Assert
    await expect(promise).rejects.toMatchObject({
      statusCode: 401,
      errorCode: errors.ERROR_CODES.UNAUTHORIZED,
      message: "Utilisateur introuvable.",
    });
    expect(findOtp).not.toHaveBeenCalled();
  });

  it("lève INVALID_OTP si aucun code actif n’existe", async () => {
    // Arrange
    jest
      .spyOn(repositories, "findUserByEmail")
      .mockResolvedValue({ id: "user-1" });
    jest.spyOn(repositories, "findLatestActiveOtpCode").mockResolvedValue(null);
    const verify = jest.spyOn(utils, "verifyOtpCode");

    // Act
    const promise = helpers.prepareEmailVerification({
      email: "alice@example.com",
      code: "001234",
    });

    // Assert
    await expect(promise).rejects.toMatchObject({
      errorCode: errors.ERROR_CODES.INVALID_OTP,
    });
    expect(verify).not.toHaveBeenCalled();
  });

  it("lève OTP_MAX_ATTEMPTS_REACHED si le code n’a plus de tentative", async () => {
    // Arrange
    jest
      .spyOn(repositories, "findUserByEmail")
      .mockResolvedValue({ id: "user-1" });
    jest
      .spyOn(repositories, "findLatestActiveOtpCode")
      .mockResolvedValue(buildOtpCode({ attempts: config.otp.maxAttempts }));
    const verify = jest.spyOn(utils, "verifyOtpCode");

    // Act
    const promise = helpers.prepareEmailVerification({
      email: "alice@example.com",
      code: "001234",
    });

    // Assert
    await expect(promise).rejects.toMatchObject({
      statusCode: 429,
      errorCode: errors.ERROR_CODES.OTP_MAX_ATTEMPTS_REACHED,
    });
    expect(verify).not.toHaveBeenCalled();
  });

  it("lève OTP_EXPIRED si le code est expiré sans vérifier le hash", async () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(fixedNow);
    jest
      .spyOn(repositories, "findUserByEmail")
      .mockResolvedValue({ id: "user-1" });
    jest
      .spyOn(repositories, "findLatestActiveOtpCode")
      .mockResolvedValue(
        buildOtpCode({ expiresAt: new Date("2026-12-21T11:59:59.000Z") }),
      );
    const verify = jest.spyOn(utils, "verifyOtpCode");

    // Act
    const promise = helpers.prepareEmailVerification({
      email: "alice@example.com",
      code: "001234",
    });

    // Assert
    await expect(promise).rejects.toMatchObject({
      statusCode: 400,
      errorCode: errors.ERROR_CODES.OTP_EXPIRED,
    });
    expect(verify).not.toHaveBeenCalled();
  });

  it("incrémente les tentatives et lève INVALID_OTP pour un mauvais code", async () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(fixedNow);
    jest
      .spyOn(repositories, "findUserByEmail")
      .mockResolvedValue({ id: "user-1" });
    jest
      .spyOn(repositories, "findLatestActiveOtpCode")
      .mockResolvedValue(buildOtpCode({ attempts: 1 }));
    jest.spyOn(utils, "verifyOtpCode").mockResolvedValue(false);
    const increment = jest
      .spyOn(repositories, "incrementOtpAttempts")
      .mockResolvedValue(2);

    // Act
    const promise = helpers.prepareEmailVerification({
      email: "alice@example.com",
      code: "999999",
    });

    // Assert
    await expect(promise).rejects.toMatchObject({
      errorCode: errors.ERROR_CODES.INVALID_OTP,
    });
    expect(increment).toHaveBeenCalledWith("otp-1");
  });

  it("incrémente les tentatives et lève OTP_MAX_ATTEMPTS_REACHED sur la dernière tentative", async () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(fixedNow);
    jest
      .spyOn(repositories, "findUserByEmail")
      .mockResolvedValue({ id: "user-1" });
    jest
      .spyOn(repositories, "findLatestActiveOtpCode")
      .mockResolvedValue(
        buildOtpCode({ attempts: config.otp.maxAttempts - 1 }),
      );
    jest.spyOn(utils, "verifyOtpCode").mockResolvedValue(false);
    jest
      .spyOn(repositories, "incrementOtpAttempts")
      .mockResolvedValue(config.otp.maxAttempts);

    // Act
    const promise = helpers.prepareEmailVerification({
      email: "alice@example.com",
      code: "999999",
    });

    // Assert
    await expect(promise).rejects.toMatchObject({
      statusCode: 429,
      errorCode: errors.ERROR_CODES.OTP_MAX_ATTEMPTS_REACHED,
    });
  });
});

describe("helpers/auth.helper — renvoi du code de vérification", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("invalide les anciens codes et en régénère un pour un compte non vérifié", async () => {
    // Arrange
    const user = {
      id: "user-1",
      email: "alice@example.com",
      emailVerified: false,
    };
    const otpPayload = {
      userId: "user-1",
      codeHash: "otp-hash",
      purpose: OTP_PURPOSE.EMAIL_VERIFICATION,
      expiresAt: new Date("2026-12-21T12:10:00.000Z"),
    };
    jest.spyOn(repositories, "findUserByEmail").mockResolvedValue(user);
    const invalidate = jest
      .spyOn(repositories, "invalidateOtpCodes")
      .mockResolvedValue({ count: 1 });
    jest.spyOn(utils, "generateOtpCode").mockReturnValue("654321");
    jest.spyOn(utils, "hashOtpCode").mockResolvedValue("otp-hash");
    jest
      .spyOn(builders, "buildOtpCodeCreatePayload")
      .mockReturnValue(otpPayload);
    const create = jest
      .spyOn(repositories, "createOtpCode")
      .mockResolvedValue({ id: "otp-2" });

    // Act
    const result = await helpers.recreateEmailVerificationCode({
      email: user.email,
    });

    // Assert
    expect(invalidate).toHaveBeenCalledWith(
      "user-1",
      OTP_PURPOSE.EMAIL_VERIFICATION,
      expect.any(Date),
    );
    expect(create).toHaveBeenCalledWith(otpPayload);
    expect(invalidate.mock.invocationCallOrder[0]).toBeLessThan(
      create.mock.invocationCallOrder[0],
    );
    expect(result).toEqual({
      user,
      code: "654321",
      expiresInMinutes: config.otp.ttlMinutes,
    });
  });

  it("renvoie null sans rien faire pour un email inconnu", async () => {
    // Arrange
    jest.spyOn(repositories, "findUserByEmail").mockResolvedValue(null);
    const invalidate = jest.spyOn(repositories, "invalidateOtpCodes");
    const createCode = jest.spyOn(repositories, "createOtpCode");

    // Act
    const result = await helpers.recreateEmailVerificationCode({
      email: "unknown@example.com",
    });

    // Assert
    expect(result).toBeNull();
    expect(invalidate).not.toHaveBeenCalled();
    expect(createCode).not.toHaveBeenCalled();
  });

  it("renvoie null sans rien faire pour un compte déjà vérifié", async () => {
    // Arrange
    jest.spyOn(repositories, "findUserByEmail").mockResolvedValue({
      id: "user-1",
      email: "alice@example.com",
      emailVerified: true,
    });
    const invalidate = jest.spyOn(repositories, "invalidateOtpCodes");
    const createCode = jest.spyOn(repositories, "createOtpCode");

    // Act
    const result = await helpers.recreateEmailVerificationCode({
      email: "alice@example.com",
    });

    // Assert
    expect(result).toBeNull();
    expect(invalidate).not.toHaveBeenCalled();
    expect(createCode).not.toHaveBeenCalled();
  });
});

describe("helpers/auth.helper — sessions et connexion", () => {
  const authUser = () => ({
    id: "user-1",
    name: "Alice",
    email: "alice@example.com",
    role: ROLE.LIBRARIAN,
    emailVerified: true,
    createdAt: new Date("2026-12-21T12:00:00.000Z"),
    updatedAt: new Date("2026-12-21T12:00:00.000Z"),
    passwordHash: "hash",
    tokenVersion: 0,
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("crée une session avec un identifiant aléatoire et un hash SHA-256", async () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(new Date("2026-12-22T12:00:00.000Z"));
    const payload = {
      sessionIdHash: "session-hash",
      userId: "user-1",
      expiresAt: new Date("2026-12-23T00:00:00.000Z"),
    };
    const uuid = jest
      .spyOn(utils, "generateUuid")
      .mockReturnValue("session-id");
    const hash = jest.spyOn(utils, "hashInSha").mockReturnValue("session-hash");
    const build = jest
      .spyOn(builders, "buildSessionData")
      .mockReturnValue(payload);
    const create = jest
      .spyOn(repositories, "createUserSession")
      .mockResolvedValue({ id: "session-row-1" });

    // Act
    const sessionId = await helpers.createSession("user-1");

    // Assert
    expect(uuid).toHaveBeenCalledWith();
    expect(hash).toHaveBeenCalledWith("session-id");
    expect(build).toHaveBeenCalledWith({
      sessionIdHash: "session-hash",
      userId: "user-1",
      expiresAt: payload.expiresAt,
    });
    expect(create).toHaveBeenCalledWith(payload);
    expect(sessionId).toBe("session-id");
  });

  it("émet une paire de jetons pour la session sans exposer le hash ni la version", () => {
    // Arrange
    const user = authUser();
    const tokens = { accessToken: "access-jwt", refreshToken: "refresh-jwt" };
    const generate = jest
      .spyOn(utils, "generateAuthTokens")
      .mockReturnValue(tokens);

    // Act
    const session = helpers.issueSession(user, "session-id");

    // Assert
    expect(generate).toHaveBeenCalledWith(user, "session-id");
    expect(session.accessToken).toBe("access-jwt");
    expect(session.refreshToken).toBe("refresh-jwt");
    expect(session.user).toMatchObject({
      id: "user-1",
      email: user.email,
      role: ROLE.LIBRARIAN,
    });
    expect(session.user).not.toHaveProperty("passwordHash");
    expect(session.user).not.toHaveProperty("tokenVersion");
  });

  it("émet uniquement un access token pour une session existante", () => {
    // Arrange
    const user = authUser();
    const generate = jest
      .spyOn(utils, "generateAccessToken")
      .mockReturnValue("access-jwt");

    // Act
    const session = helpers.issueAccessToken(user, "session-id");

    // Assert
    expect(generate).toHaveBeenCalledWith(user, "session-id");
    expect(session).toMatchObject({
      accessToken: "access-jwt",
      user: { id: "user-1", email: user.email, role: ROLE.LIBRARIAN },
    });
    expect(session).not.toHaveProperty("refreshToken");
    expect(session.user).not.toHaveProperty("passwordHash");
    expect(session.user).not.toHaveProperty("tokenVersion");
  });

  it("retrouve une session active par son hash", async () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(new Date("2026-12-23T12:00:00.000Z"));
    const userSession = {
      id: "session-row-1",
      sessionIdHash: "session-hash",
      expiresAt: new Date("2026-12-23T12:10:00.000Z"),
      revokedAt: null,
    };
    const hash = jest.spyOn(utils, "hashInSha").mockReturnValue("session-hash");
    const find = jest
      .spyOn(repositories, "findSessionBySessionId")
      .mockResolvedValue(userSession);

    // Act
    const result = await helpers.findActiveSession("session-id");

    // Assert
    expect(hash).toHaveBeenCalledWith("session-id");
    expect(find).toHaveBeenCalledWith("session-hash");
    expect(result).toBe(userSession);
  });

  it.each([
    ["session absente", null, errors.ERROR_CODES.SESSION_NOT_FOUND, 401],
    [
      "session expirée",
      {
        expiresAt: new Date("2020-01-01T00:00:00.000Z"),
        revokedAt: null,
      },
      errors.ERROR_CODES.SESSION_EXPIRED,
      401,
    ],
    [
      "session révoquée",
      {
        expiresAt: new Date("2999-01-01T00:00:00.000Z"),
        revokedAt: new Date("2026-12-22T12:00:00.000Z"),
      },
      errors.ERROR_CODES.SESSION_REVOKED,
      401,
    ],
  ])(
    "refuse une session %s via la règle adaptée",
    async (_label, userSession, errorCode, statusCode) => {
      // Arrange
      jest.spyOn(utils, "hashInSha").mockReturnValue("session-hash");
      jest
        .spyOn(repositories, "findSessionBySessionId")
        .mockResolvedValue(userSession);

      // Act
      const promise = helpers.findActiveSession("session-id");

      // Assert
      await expect(promise).rejects.toMatchObject({
        statusCode,
        errorCode,
      });
    },
  );

  it("refuse la recherche d'une session sans identifiant", async () => {
    // Arrange
    const find = jest.spyOn(repositories, "findSessionBySessionId");

    // Act
    const promise = helpers.findActiveSession(undefined);

    // Assert
    await expect(promise).rejects.toMatchObject({
      statusCode: 401,
      errorCode: errors.ERROR_CODES.SESSION_NOT_FOUND,
    });
    expect(find).not.toHaveBeenCalled();
  });
});

describe("helpers/auth.helper — déconnexion", () => {
  const activeSession = {
    id: "session-row-1",
    sessionIdHash: "session-hash",
    expiresAt: new Date("2999-01-01T00:00:00.000Z"),
    revokedAt: null,
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const mockActiveSession = (payload) => {
    jest.spyOn(utils, "hashInSha").mockReturnValue("session-hash");
    jest
      .spyOn(repositories, "findSessionBySessionId")
      .mockResolvedValue(activeSession);
  };

  it("préfère l'access token valide pour résoudre la session", async () => {
    // Arrange
    const user = { id: "user-1", tokenVersion: 0, role: ROLE.LIBRARIAN };
    const verifyAccess = jest
      .spyOn(utils, "verifyAccessToken")
      .mockReturnValue({
        userId: user.id,
        sessionId: "session-id",
        tokenVersion: 0,
      });
    const verifyRefresh = jest.spyOn(utils, "verifyRefreshToken");
    jest.spyOn(repositories, "findUserById").mockResolvedValue(user);
    mockActiveSession();

    // Act
    const result = await helpers.resolveLogoutUser({
      accessToken: "access",
      refreshToken: "refresh",
    });

    // Assert
    expect(result).toBe(activeSession);
    expect(verifyAccess).toHaveBeenCalledWith("access");
    expect(verifyRefresh).not.toHaveBeenCalled();
    expect(repositories.findUserById).toHaveBeenCalledWith(
      user.id,
      views.USER_SESSION_VIEW,
    );
  });

  it("se rabat sur le cookie refresh si l'access token est invalide", async () => {
    // Arrange
    const user = { id: "user-1", tokenVersion: 0, role: ROLE.LIBRARIAN };
    jest.spyOn(utils, "verifyAccessToken").mockImplementation(() => {
      throw new Error("invalid");
    });
    const verifyRefresh = jest
      .spyOn(utils, "verifyRefreshToken")
      .mockReturnValue({
        userId: user.id,
        sessionId: "session-id",
        tokenVersion: 0,
      });
    jest.spyOn(repositories, "findUserById").mockResolvedValue(user);
    mockActiveSession();

    // Act
    const result = await helpers.resolveLogoutUser({
      accessToken: "invalid",
      refreshToken: "refresh",
    });

    // Assert
    expect(result).toBe(activeSession);
    expect(verifyRefresh).toHaveBeenCalledWith("refresh");
  });

  it("lève UNAUTHORIZED sans jeton valide", async () => {
    // Act & Assert
    await expect(
      helpers.resolveLogoutUser({ accessToken: null, refreshToken: null }),
    ).rejects.toMatchObject({
      statusCode: 401,
      errorCode: errors.ERROR_CODES.UNAUTHORIZED,
    });
  });
});

describe("helpers/auth.helper — mot de passe oublié", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("invalide les anciens codes et jetons puis génère un code de réinitialisation", async () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(new Date("2026-12-24T12:00:00.000Z"));
    const user = { id: "user-1", email: "alice@example.com" };
    const payload = {
      userId: user.id,
      codeHash: "otp-hash",
      purpose: OTP_PURPOSE.PASSWORD_RESET,
      expiresAt: new Date("2026-12-24T12:10:00.000Z"),
    };
    const find = jest
      .spyOn(repositories, "findUserByEmail")
      .mockResolvedValue(user);
    const invalidateOtp = jest
      .spyOn(repositories, "invalidateOtpCodes")
      .mockResolvedValue({ count: 1 });
    const invalidateTokens = jest
      .spyOn(repositories, "invalidatePasswordResetTokens")
      .mockResolvedValue({ count: 1 });
    jest.spyOn(utils, "generateOtpCode").mockReturnValue("654321");
    jest.spyOn(utils, "hashOtpCode").mockResolvedValue("otp-hash");
    jest.spyOn(builders, "buildOtpCodeCreatePayload").mockReturnValue(payload);
    const createOtp = jest
      .spyOn(repositories, "createOtpCode")
      .mockResolvedValue({ id: "otp-1" });

    // Act
    const result = await helpers.preparePasswordResetRequest({
      email: user.email,
    });

    // Assert
    expect(find).toHaveBeenCalledWith(user.email, views.USER_PUBLIC_VIEW);
    expect(invalidateOtp).toHaveBeenCalledWith(
      user.id,
      OTP_PURPOSE.PASSWORD_RESET,
      new Date("2026-12-24T12:00:00.000Z"),
    );
    expect(invalidateTokens).toHaveBeenCalledWith(
      user.id,
      new Date("2026-12-24T12:00:00.000Z"),
    );
    expect(createOtp).toHaveBeenCalledWith(payload);
    expect(invalidateOtp.mock.invocationCallOrder[0]).toBeLessThan(
      invalidateTokens.mock.invocationCallOrder[0],
    );
    expect(invalidateTokens.mock.invocationCallOrder[0]).toBeLessThan(
      createOtp.mock.invocationCallOrder[0],
    );
    expect(result).toEqual({
      user,
      code: "654321",
      expiresInMinutes: config.otp.ttlMinutes,
    });
  });

  it("renvoie null sans invalider ni créer de code pour un email inconnu", async () => {
    // Arrange
    jest.spyOn(repositories, "findUserByEmail").mockResolvedValue(null);
    const invalidateOtp = jest.spyOn(repositories, "invalidateOtpCodes");
    const invalidateTokens = jest.spyOn(
      repositories,
      "invalidatePasswordResetTokens",
    );
    const createCode = jest.spyOn(helpers, "createPasswordResetCode");

    // Act
    const result = await helpers.preparePasswordResetRequest({
      email: "unknown@example.com",
    });

    // Assert
    expect(result).toBeNull();
    expect(invalidateOtp).not.toHaveBeenCalled();
    expect(invalidateTokens).not.toHaveBeenCalled();
    expect(createCode).not.toHaveBeenCalled();
  });

  it("génère, hache et persiste un code de réinitialisation", async () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(new Date("2026-12-24T12:00:00.000Z"));
    const user = { id: "user-1" };
    const expiresAt = new Date("2026-12-24T12:10:00.000Z");
    const payload = {
      userId: "user-1",
      codeHash: "otp-hash",
      purpose: OTP_PURPOSE.PASSWORD_RESET,
      expiresAt,
    };
    const generate = jest
      .spyOn(utils, "generateOtpCode")
      .mockReturnValue("654321");
    const hash = jest.spyOn(utils, "hashOtpCode").mockResolvedValue("otp-hash");
    const build = jest
      .spyOn(builders, "buildOtpCodeCreatePayload")
      .mockReturnValue(payload);
    const create = jest
      .spyOn(repositories, "createOtpCode")
      .mockResolvedValue({ id: "otp-1" });

    // Act
    const result = await helpers.createPasswordResetCode({ user });

    // Assert
    expect(generate).toHaveBeenCalledWith(config.otp.codeLength);
    expect(hash).toHaveBeenCalledWith("654321");
    expect(build).toHaveBeenCalledWith(payload);
    expect(create).toHaveBeenCalledWith(payload);
    expect(result).toEqual({
      code: "654321",
      expiresInMinutes: config.otp.ttlMinutes,
    });
  });

  it("valide le code de réinitialisation et prépare le jeton opaque à usage unique", async () => {
    // Arrange
    const now = new Date("2026-12-24T12:00:00.000Z");
    const expiresAt = new Date("2026-12-24T12:10:00.000Z");
    jest.useFakeTimers().setSystemTime(now);
    const user = { id: "user-1", email: "alice@example.com" };
    const otpCode = {
      id: "otp-1",
      codeHash: "otp-hash",
      attempts: 0,
      consumedAt: null,
      expiresAt: new Date("2026-12-24T12:10:00.000Z"),
    };
    const token = {
      userId: user.id,
      tokenHash: "token-hash",
      expiresAt,
    };
    jest.spyOn(repositories, "findUserByEmail").mockResolvedValue(user);
    const findOtp = jest
      .spyOn(repositories, "findLatestActiveOtpCode")
      .mockResolvedValue(otpCode);
    const verify = jest.spyOn(utils, "verifyOtpCode").mockResolvedValue(true);
    const increment = jest.spyOn(repositories, "incrementOtpAttempts");
    const generate = jest
      .spyOn(utils, "generateResetToken")
      .mockReturnValue("reset-token");
    const hash = jest.spyOn(utils, "hashInSha").mockReturnValue("token-hash");
    const build = jest
      .spyOn(builders, "buildPasswordResetTokenPayload")
      .mockReturnValue(token);

    // Act
    const result = await helpers.preparePasswordResetVerification({
      email: user.email,
      code: "654321",
    });

    // Assert
    expect(findOtp).toHaveBeenCalledWith(user.id, OTP_PURPOSE.PASSWORD_RESET);
    expect(verify).toHaveBeenCalledWith("654321", "otp-hash");
    expect(increment).not.toHaveBeenCalled();
    expect(generate).toHaveBeenCalledWith();
    expect(hash).toHaveBeenCalledWith("reset-token");
    expect(build).toHaveBeenCalledWith({
      userId: user.id,
      tokenHash: "token-hash",
      expiresAt,
    });
    expect(result).toEqual({
      otpCodeId: "otp-1",
      consumedAt: now,
      token,
      resetToken: "reset-token",
    });
  });

  it("refuse un email inconnu avec INVALID_OTP et requiresNewCode", async () => {
    // Arrange
    jest.spyOn(repositories, "findUserByEmail").mockResolvedValue(null);
    const findOtp = jest
      .spyOn(repositories, "findLatestActiveOtpCode")
      .mockResolvedValue(null);

    // Act
    const promise = helpers.preparePasswordResetVerification({
      email: "unknown@example.com",
      code: "654321",
    });

    // Assert
    await expect(promise).rejects.toMatchObject({
      statusCode: 400,
      errorCode: errors.ERROR_CODES.INVALID_OTP,
      data: { requiresNewCode: true },
    });
    expect(findOtp).not.toHaveBeenCalled();
  });

  it("incrémente les tentatives et refuse un mauvais code avec requiresNewCode false", async () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(new Date("2026-12-24T12:00:00.000Z"));
    jest
      .spyOn(repositories, "findUserByEmail")
      .mockResolvedValue({ id: "user-1" });
    jest.spyOn(repositories, "findLatestActiveOtpCode").mockResolvedValue({
      id: "otp-1",
      codeHash: "otp-hash",
      attempts: 0,
      consumedAt: null,
      expiresAt: new Date("2026-12-24T12:10:00.000Z"),
    });
    jest.spyOn(utils, "verifyOtpCode").mockResolvedValue(false);
    const increment = jest
      .spyOn(repositories, "incrementOtpAttempts")
      .mockResolvedValue(1);
    const generate = jest.spyOn(utils, "generateResetToken");

    // Act
    const promise = helpers.preparePasswordResetVerification({
      email: "alice@example.com",
      code: "999999",
    });

    // Assert
    await expect(promise).rejects.toMatchObject({
      statusCode: 400,
      errorCode: errors.ERROR_CODES.INVALID_OTP,
      data: { requiresNewCode: false },
    });
    expect(increment).toHaveBeenCalledWith("otp-1");
    expect(generate).not.toHaveBeenCalled();
  });

  it("vérifie le jeton de réinitialisation puis prépare le changement de mot de passe", async () => {
    // Arrange
    const now = new Date("2026-12-24T12:00:00.000Z");
    jest.useFakeTimers().setSystemTime(now);
    const token = {
      id: "token-1",
      userId: "user-1",
      expiresAt: new Date("2026-12-24T12:10:00.000Z"),
      usedAt: null,
    };
    const payload = {
      tokenId: "token-1",
      userId: "user-1",
      passwordHash: "new-hash",
      revokedAt: now,
    };
    const hash = jest.spyOn(utils, "hashInSha").mockReturnValue("token-hash");
    const find = jest
      .spyOn(repositories, "findPasswordResetTokenByHash")
      .mockResolvedValue(token);
    const hashPassword = jest
      .spyOn(utils, "hashPassword")
      .mockResolvedValue("new-hash");
    const build = jest
      .spyOn(builders, "buildPasswordResetPayload")
      .mockReturnValue(payload);

    // Act
    const result = await helpers.preparePasswordReset({
      resetToken: "reset-token",
      newPassword: "Nouveau123!",
    });

    // Assert
    expect(hash).toHaveBeenCalledWith("reset-token");
    expect(find).toHaveBeenCalledWith("token-hash");
    expect(hashPassword).toHaveBeenCalledWith("Nouveau123!");
    expect(build).toHaveBeenCalledWith({
      tokenId: "token-1",
      userId: "user-1",
      passwordHash: "new-hash",
      revokedAt: now,
    });
    expect(result).toBe(payload);
  });

  it("refuse un jeton expiré sans hacher le nouveau mot de passe", async () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(new Date("2026-12-24T12:00:00.000Z"));
    jest.spyOn(utils, "hashInSha").mockReturnValue("token-hash");
    jest.spyOn(repositories, "findPasswordResetTokenByHash").mockResolvedValue({
      id: "token-1",
      userId: "user-1",
      expiresAt: new Date("2026-12-24T11:59:59.000Z"),
      usedAt: null,
    });
    const hashPassword = jest.spyOn(utils, "hashPassword");

    // Act
    const promise = helpers.preparePasswordReset({
      resetToken: "reset-token",
      newPassword: "Nouveau123!",
    });

    // Assert
    await expect(promise).rejects.toMatchObject({
      statusCode: 400,
      errorCode: errors.ERROR_CODES.INVALID_PASSWORD_RESET_TOKEN,
      data: { requiresNewCode: true },
    });
    expect(hashPassword).not.toHaveBeenCalled();
  });
});
