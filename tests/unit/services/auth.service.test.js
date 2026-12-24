const services = require("../../../src/services");
const notifications = require("../../../src/services/notifications");
const helpers = require("../../../src/helpers");
const utils = require("../../../src/utils");
const rules = require("../../../src/rules");
const repositories = require("../../../src/repositories");
const views = require("../../../src/views");
const builders = require("../../../src/builders");
const errors = require("../../../src/errors");
const {
  buildRegisterPayload,
  buildUser,
} = require("../../fixtures/users.fixture");

describe("services/auth.service", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("orchestre la préparation, la création, le code de vérification puis la notification", async () => {
    // Arrange
    const data = buildRegisterPayload();
    const payload = {
      name: data.name,
      email: data.email,
      passwordHash: "hashed",
    };
    const user = buildUser({ name: data.name, email: data.email });
    const prepare = jest
      .spyOn(helpers, "prepareRegistration")
      .mockResolvedValue(payload);
    const create = jest
      .spyOn(repositories, "createUser")
      .mockResolvedValue(user);
    const createCode = jest
      .spyOn(helpers, "createEmailVerificationCode")
      .mockResolvedValue({ code: "123456", expiresInMinutes: 10 });
    const notify = jest
      .spyOn(notifications, "notifyEmailVerificationCode")
      .mockResolvedValue(true);

    // Act
    const result = await services.registerUser(data);

    // Assert
    expect(prepare).toHaveBeenCalledWith(data);
    expect(create).toHaveBeenCalledWith(payload, views.USER_PUBLIC_VIEW);
    expect(createCode).toHaveBeenCalledWith({ user });
    expect(notify).toHaveBeenCalledWith({
      user,
      code: "123456",
      expiresInMinutes: 10,
    });
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      create.mock.invocationCallOrder[0],
    );
    expect(create.mock.invocationCallOrder[0]).toBeLessThan(
      createCode.mock.invocationCallOrder[0],
    );
    expect(createCode.mock.invocationCallOrder[0]).toBeLessThan(
      notify.mock.invocationCallOrder[0],
    );
    expect(result).toBe(user);
  });

  it("propage l’erreur du helper sans créer l’utilisateur", async () => {
    // Arrange
    const error = new Error("boom");
    jest.spyOn(helpers, "prepareRegistration").mockRejectedValue(error);
    const create = jest.spyOn(repositories, "createUser");
    const createCode = jest.spyOn(helpers, "createEmailVerificationCode");
    const notify = jest.spyOn(notifications, "notifyEmailVerificationCode");

    // Act
    const promise = services.registerUser({});

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(create).not.toHaveBeenCalled();
    expect(createCode).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it("propage l’erreur de création du code sans envoyer d’email", async () => {
    // Arrange
    const data = buildRegisterPayload();
    const user = buildUser({ name: data.name, email: data.email });
    const error = new Error("otp failure");
    jest.spyOn(helpers, "prepareRegistration").mockResolvedValue({});
    jest.spyOn(repositories, "createUser").mockResolvedValue(user);
    jest.spyOn(helpers, "createEmailVerificationCode").mockRejectedValue(error);
    const notify = jest.spyOn(notifications, "notifyEmailVerificationCode");

    // Act
    const promise = services.registerUser(data);

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(notify).not.toHaveBeenCalled();
  });

  it("orchestre la préparation puis la validation de l’email", async () => {
    // Arrange
    const data = { email: "alice@example.com", code: "001234" };
    const payload = {
      otpCodeId: "otp-1",
      userId: "user-1",
      consumedAt: new Date(),
    };
    const user = buildUser({ emailVerified: true });
    const prepare = jest
      .spyOn(helpers, "prepareEmailVerification")
      .mockResolvedValue(payload);
    const verify = jest
      .spyOn(repositories, "verifyUserEmailWithOtp")
      .mockResolvedValue(user);

    // Act
    const result = await services.verifyEmail(data);

    // Assert
    expect(prepare).toHaveBeenCalledWith(data);
    expect(verify).toHaveBeenCalledWith(payload, views.USER_PUBLIC_VIEW);
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      verify.mock.invocationCallOrder[0],
    );
    expect(result).toBe(user);
  });

  it("propage l’erreur de préparation sans vérifier l’email", async () => {
    // Arrange
    const error = new Error("invalid otp");
    jest.spyOn(helpers, "prepareEmailVerification").mockRejectedValue(error);
    const verify = jest.spyOn(repositories, "verifyUserEmailWithOtp");

    // Act
    const promise = services.verifyEmail({
      email: "alice@example.com",
      code: "000000",
    });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(verify).not.toHaveBeenCalled();
  });

  it("orchestre la régénération du code puis sa notification", async () => {
    // Arrange
    const data = { email: "alice@example.com" };
    const verification = {
      user: buildUser({ email: data.email }),
      code: "654321",
      expiresInMinutes: 10,
    };
    const recreate = jest
      .spyOn(helpers, "recreateEmailVerificationCode")
      .mockResolvedValue(verification);
    const notify = jest
      .spyOn(notifications, "notifyEmailVerificationCode")
      .mockResolvedValue(true);

    // Act
    await services.resendOtp(data);

    // Assert
    expect(recreate).toHaveBeenCalledWith(data);
    expect(notify).toHaveBeenCalledWith(verification);
    expect(recreate.mock.invocationCallOrder[0]).toBeLessThan(
      notify.mock.invocationCallOrder[0],
    );
  });

  it("propage l’erreur de régénération sans notifier", async () => {
    // Arrange
    const error = new Error("boom");
    jest
      .spyOn(helpers, "recreateEmailVerificationCode")
      .mockRejectedValue(error);
    const notify = jest.spyOn(notifications, "notifyEmailVerificationCode");

    // Act
    const promise = services.resendOtp({ email: "alice@example.com" });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(notify).not.toHaveBeenCalled();
  });

  it("orchestre la préparation puis la mise à jour du mot de passe et la révocation des sessions", async () => {
    // Arrange
    const data = {
      userId: "user-1",
      currentPassword: "Secret123!",
      newPassword: "Nouveau123!",
    };
    const payload = {
      userId: "user-1",
      passwordHash: "new-hash",
      revokedAt: new Date("2026-12-24T12:00:00.000Z"),
    };
    const prepare = jest
      .spyOn(helpers, "preparePasswordChange")
      .mockResolvedValue(payload);
    const update = jest
      .spyOn(repositories, "updateUserPasswordAndRevokeSessions")
      .mockResolvedValue({ id: "user-1" });

    // Act
    const result = await services.changePassword(data);

    // Assert
    expect(prepare).toHaveBeenCalledWith(data);
    expect(update).toHaveBeenCalledWith(payload, views.USER_PUBLIC_VIEW);
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      update.mock.invocationCallOrder[0],
    );
    expect(result).toBeUndefined();
  });

  it("propage l’erreur de préparation sans mettre à jour le mot de passe", async () => {
    // Arrange
    const error = errors.invalidCurrentPasswordError();
    jest.spyOn(helpers, "preparePasswordChange").mockRejectedValue(error);
    const update = jest.spyOn(
      repositories,
      "updateUserPasswordAndRevokeSessions",
    );

    // Act
    const promise = services.changePassword({
      userId: "user-1",
      currentPassword: "Mauvais123!",
      newPassword: "Nouveau123!",
    });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(update).not.toHaveBeenCalled();
  });

  it("orchestre la connexion, la création de session puis l’émission des jetons", async () => {
    // Arrange
    const data = { email: "alice@example.com", password: "secret123" };
    const user = buildUser({ passwordHash: "hash", emailVerified: true });
    const session = {
      accessToken: "access-jwt",
      refreshToken: "refresh-jwt",
      user,
    };
    const find = jest
      .spyOn(repositories, "findUserByEmail")
      .mockResolvedValue(user);
    const credentials = jest
      .spyOn(rules, "ensureCredentialsValid")
      .mockResolvedValue(undefined);
    const emailVerified = jest.spyOn(rules, "ensureEmailVerified");
    const createSession = jest
      .spyOn(helpers, "createSession")
      .mockResolvedValue("session-id");
    const issue = jest.spyOn(helpers, "issueSession").mockReturnValue(session);

    // Act
    const result = await services.loginUser(data);

    // Assert
    expect(find).toHaveBeenCalledWith(data.email, views.USER_AUTH_VIEW);
    expect(credentials).toHaveBeenCalledWith(user, data.password);
    expect(emailVerified).toHaveBeenCalledWith(user);
    expect(createSession).toHaveBeenCalledWith(user.id);
    expect(issue).toHaveBeenCalledWith(user, "session-id");
    expect(find.mock.invocationCallOrder[0]).toBeLessThan(
      credentials.mock.invocationCallOrder[0],
    );
    expect(credentials.mock.invocationCallOrder[0]).toBeLessThan(
      emailVerified.mock.invocationCallOrder[0],
    );
    expect(emailVerified.mock.invocationCallOrder[0]).toBeLessThan(
      createSession.mock.invocationCallOrder[0],
    );
    expect(createSession.mock.invocationCallOrder[0]).toBeLessThan(
      issue.mock.invocationCallOrder[0],
    );
    expect(result).toBe(session);
  });

  it("propage l’erreur de connexion sans créer de session", async () => {
    // Arrange
    const error = errors.invalidCredentialsError();
    jest.spyOn(repositories, "findUserByEmail").mockResolvedValue(null);
    jest.spyOn(rules, "ensureCredentialsValid").mockRejectedValue(error);
    const createSession = jest.spyOn(helpers, "createSession");
    const issue = jest.spyOn(helpers, "issueSession");

    // Act
    const promise = services.loginUser({
      email: "unknown@example.com",
      password: "secret123",
    });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(createSession).not.toHaveBeenCalled();
    expect(issue).not.toHaveBeenCalled();
  });

  it("vérifie le refresh token, l’utilisateur et la session puis émet un access token", async () => {
    // Arrange
    const user = buildUser();
    const payload = {
      userId: user.id,
      sessionId: "session-id",
      tokenVersion: 0,
      type: "refresh",
    };
    const session = {
      accessToken: "new-access",
      user,
    };
    const verify = jest
      .spyOn(utils, "verifyRefreshToken")
      .mockReturnValue(payload);
    const find = jest
      .spyOn(repositories, "findUserById")
      .mockResolvedValue(user);
    const userExists = jest.spyOn(rules, "ensureUserExists");
    const tokenVersion = jest.spyOn(rules, "ensureTokenVersionMatches");
    const findActiveSession = jest
      .spyOn(helpers, "findActiveSession")
      .mockResolvedValue({ id: "session-row-1" });
    const issue = jest
      .spyOn(helpers, "issueAccessToken")
      .mockReturnValue(session);

    // Act
    const result = await services.refreshSession("old-refresh");

    // Assert
    expect(verify).toHaveBeenCalledWith("old-refresh");
    expect(find).toHaveBeenCalledWith(user.id, views.USER_SESSION_VIEW);
    expect(userExists).toHaveBeenCalledWith(user);
    expect(tokenVersion).toHaveBeenCalledWith(user, payload.tokenVersion);
    expect(findActiveSession).toHaveBeenCalledWith("session-id");
    expect(issue).toHaveBeenCalledWith(user, "session-id");
    expect(verify.mock.invocationCallOrder[0]).toBeLessThan(
      find.mock.invocationCallOrder[0],
    );
    expect(find.mock.invocationCallOrder[0]).toBeLessThan(
      userExists.mock.invocationCallOrder[0],
    );
    expect(userExists.mock.invocationCallOrder[0]).toBeLessThan(
      tokenVersion.mock.invocationCallOrder[0],
    );
    expect(tokenVersion.mock.invocationCallOrder[0]).toBeLessThan(
      findActiveSession.mock.invocationCallOrder[0],
    );
    expect(findActiveSession.mock.invocationCallOrder[0]).toBeLessThan(
      issue.mock.invocationCallOrder[0],
    );
    expect(result).toBe(session);
  });

  it("propage l’erreur de refresh token sans réémettre de session", async () => {
    // Arrange
    const error = errors.unauthorizedError();
    jest.spyOn(utils, "verifyRefreshToken").mockImplementation(() => {
      throw error;
    });
    const find = jest.spyOn(repositories, "findUserById");
    const issue = jest.spyOn(helpers, "issueAccessToken");

    // Act
    const promise = services.refreshSession("bad-refresh");

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(find).not.toHaveBeenCalled();
    expect(issue).not.toHaveBeenCalled();
  });

  it("propage l’erreur de session inactive sans émettre de jeton", async () => {
    // Arrange
    const user = buildUser();
    const payload = {
      userId: user.id,
      sessionId: "session-id",
      tokenVersion: 0,
      type: "refresh",
    };
    const error = errors.sessionRevokedError();
    jest.spyOn(utils, "verifyRefreshToken").mockReturnValue(payload);
    jest.spyOn(repositories, "findUserById").mockResolvedValue(user);
    jest.spyOn(rules, "ensureUserExists");
    jest.spyOn(rules, "ensureTokenVersionMatches");
    jest.spyOn(helpers, "findActiveSession").mockRejectedValue(error);
    const issue = jest.spyOn(helpers, "issueAccessToken");

    // Act
    const promise = services.refreshSession("revoked-refresh");

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(issue).not.toHaveBeenCalled();
  });

  it("résout la session courante puis la révoque à la déconnexion", async () => {
    // Arrange
    const session = {
      id: "session-row-1",
      sessionIdHash: "session-hash",
    };
    const tokens = { accessToken: "access", refreshToken: "refresh" };
    const revokedAt = new Date("2026-12-22T12:00:00.000Z");
    const resolve = jest
      .spyOn(helpers, "resolveLogoutUser")
      .mockResolvedValue(session);
    const build = jest
      .spyOn(builders, "buildSessionRevokedData")
      .mockReturnValue({ revokedAt });
    const update = jest
      .spyOn(repositories, "updateUserSession")
      .mockResolvedValue({ ...session, revokedAt });

    // Act
    await services.logoutUser(tokens);

    // Assert
    expect(resolve).toHaveBeenCalledWith(tokens);
    expect(build).toHaveBeenCalledWith();
    expect(update).toHaveBeenCalledWith("session-hash", { revokedAt });
  });

  it("propage l'erreur de déconnexion sans révoquer de session", async () => {
    // Arrange
    const error = errors.unauthorizedError();
    jest.spyOn(helpers, "resolveLogoutUser").mockRejectedValue(error);
    const update = jest.spyOn(repositories, "updateUserSession");

    // Act
    const promise = services.logoutUser({
      accessToken: null,
      refreshToken: null,
    });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("services/auth.service — mot de passe oublié", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("orchestre la préparation de la demande puis la notification", async () => {
    // Arrange
    const data = { email: "alice@example.com" };
    const resetRequest = {
      user: buildUser({ email: data.email }),
      code: "654321",
      expiresInMinutes: 10,
    };
    const prepare = jest
      .spyOn(helpers, "preparePasswordResetRequest")
      .mockResolvedValue(resetRequest);
    const notify = jest
      .spyOn(notifications, "notifyPasswordResetCode")
      .mockResolvedValue(true);

    // Act
    const result = await services.forgotPassword(data);

    // Assert
    expect(prepare).toHaveBeenCalledWith(data);
    expect(notify).toHaveBeenCalledWith(resetRequest);
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      notify.mock.invocationCallOrder[0],
    );
    expect(result).toBeUndefined();
  });

  it("notifie sans générer de code pour un email inconnu", async () => {
    // Arrange
    const data = { email: "unknown@example.com" };
    jest.spyOn(helpers, "preparePasswordResetRequest").mockResolvedValue(null);
    const notify = jest
      .spyOn(notifications, "notifyPasswordResetCode")
      .mockResolvedValue(false);

    // Act
    await services.forgotPassword(data);

    // Assert
    expect(notify).toHaveBeenCalledWith(null);
  });

  it("vérifie le code puis consomme l’OTP et crée le jeton opaque", async () => {
    // Arrange
    const data = { email: "alice@example.com", code: "654321" };
    const payload = {
      otpCodeId: "otp-1",
      consumedAt: new Date("2026-12-24T12:00:00.000Z"),
      token: {
        userId: "user-1",
        tokenHash: "token-hash",
        expiresAt: new Date("2026-12-24T12:10:00.000Z"),
      },
      resetToken: "reset-token",
    };
    const prepare = jest
      .spyOn(helpers, "preparePasswordResetVerification")
      .mockResolvedValue(payload);
    const consume = jest
      .spyOn(repositories, "consumeOtpAndCreatePasswordResetToken")
      .mockResolvedValue({ id: "token-1" });

    // Act
    const result = await services.verifyResetCode(data);

    // Assert
    expect(prepare).toHaveBeenCalledWith(data);
    expect(consume).toHaveBeenCalledWith(payload);
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      consume.mock.invocationCallOrder[0],
    );
    expect(result).toEqual({ resetToken: "reset-token" });
    expect(result).not.toHaveProperty("expiresAt");
    expect(result).not.toHaveProperty("expiresInMinutes");
  });

  it("propage l’erreur de vérification sans consommer l’OTP", async () => {
    // Arrange
    const error = errors.invalidOtpError();
    jest
      .spyOn(helpers, "preparePasswordResetVerification")
      .mockRejectedValue(error);
    const consume = jest.spyOn(
      repositories,
      "consumeOtpAndCreatePasswordResetToken",
    );

    // Act
    const promise = services.verifyResetCode({
      email: "alice@example.com",
      code: "999999",
    });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(consume).not.toHaveBeenCalled();
  });

  it("réinitialise le mot de passe à partir du jeton et vérifie la transaction", async () => {
    // Arrange
    const data = {
      resetToken: "reset-token",
      newPassword: "Nouveau123!",
    };
    const payload = {
      tokenId: "token-1",
      userId: "user-1",
      passwordHash: "new-hash",
      revokedAt: new Date("2026-12-24T12:00:00.000Z"),
    };
    const user = buildUser();
    const prepare = jest
      .spyOn(helpers, "preparePasswordReset")
      .mockResolvedValue(payload);
    const reset = jest
      .spyOn(repositories, "resetUserPasswordWithToken")
      .mockResolvedValue(user);
    const completed = jest.spyOn(rules, "ensurePasswordResetCompleted");

    // Act
    const result = await services.resetPassword(data);

    // Assert
    expect(prepare).toHaveBeenCalledWith(data);
    expect(reset).toHaveBeenCalledWith(payload, views.USER_PUBLIC_VIEW);
    expect(completed).toHaveBeenCalledWith(user);
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      reset.mock.invocationCallOrder[0],
    );
    expect(reset.mock.invocationCallOrder[0]).toBeLessThan(
      completed.mock.invocationCallOrder[0],
    );
    expect(result).toBeUndefined();
  });

  it("échoue avec INVALID_PASSWORD_RESET_TOKEN si le jeton n’a pas pu être consommé", async () => {
    // Arrange
    const payload = {
      tokenId: "token-1",
      userId: "user-1",
      passwordHash: "new-hash",
      revokedAt: new Date("2026-12-24T12:00:00.000Z"),
    };
    jest.spyOn(helpers, "preparePasswordReset").mockResolvedValue(payload);
    jest
      .spyOn(repositories, "resetUserPasswordWithToken")
      .mockResolvedValue(null);

    // Act
    const promise = services.resetPassword({
      resetToken: "reset-token",
      newPassword: "Nouveau123!",
    });

    // Assert
    await expect(promise).rejects.toMatchObject({
      statusCode: 400,
      errorCode: errors.ERROR_CODES.INVALID_PASSWORD_RESET_TOKEN,
      data: { requiresNewCode: true },
    });
  });
});
