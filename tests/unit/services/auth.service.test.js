const services = require("../../../src/services");
const notifications = require("../../../src/services/notifications");
const helpers = require("../../../src/helpers");
const utils = require("../../../src/utils");
const rules = require("../../../src/rules/auth.rules");
const repositories = require("../../../src/repositories");
const views = require("../../../src/views");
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

  it("orchestre la connexion puis l’émission de la session", async () => {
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
    const issue = jest.spyOn(helpers, "issueSession").mockReturnValue(session);

    // Act
    const result = await services.loginUser(data);

    // Assert
    expect(find).toHaveBeenCalledWith(data.email, views.USER_AUTH_VIEW);
    expect(credentials).toHaveBeenCalledWith(user, data.password);
    expect(emailVerified).toHaveBeenCalledWith(user);
    expect(issue).toHaveBeenCalledWith(user);
    expect(find.mock.invocationCallOrder[0]).toBeLessThan(
      credentials.mock.invocationCallOrder[0],
    );
    expect(credentials.mock.invocationCallOrder[0]).toBeLessThan(
      emailVerified.mock.invocationCallOrder[0],
    );
    expect(emailVerified.mock.invocationCallOrder[0]).toBeLessThan(
      issue.mock.invocationCallOrder[0],
    );
    expect(result).toBe(session);
  });

  it("propage l’erreur de connexion sans émettre de session", async () => {
    // Arrange
    const error = errors.invalidCredentialsError();
    jest.spyOn(repositories, "findUserByEmail").mockResolvedValue(null);
    jest.spyOn(rules, "ensureCredentialsValid").mockRejectedValue(error);
    const issue = jest.spyOn(helpers, "issueSession");

    // Act
    const promise = services.loginUser({
      email: "unknown@example.com",
      password: "secret123",
    });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(issue).not.toHaveBeenCalled();
  });

  it("charge la projection publique de l’utilisateur courant", async () => {
    // Arrange
    const user = buildUser();
    const find = jest
      .spyOn(repositories, "findUserById")
      .mockResolvedValue(user);
    const userExists = jest.spyOn(rules, "ensureUserExists");
    const tokenVersion = jest.spyOn(rules, "ensureTokenVersionMatches");

    // Act
    const result = await services.getCurrentUser(user.id, user.tokenVersion);

    // Assert
    expect(find).toHaveBeenCalledWith(user.id, {
      ...views.USER_PUBLIC_VIEW,
      tokenVersion: true,
    });
    expect(userExists).toHaveBeenCalledWith(user);
    expect(tokenVersion).toHaveBeenCalledWith(user, user.tokenVersion);
    expect(result).not.toHaveProperty("tokenVersion");
    expect(result).toMatchObject({
      id: user.id,
      name: user.name,
      email: user.email,
    });
  });

  it("propage UNAUTHORIZED si la règle d’existence refuse l’utilisateur courant", async () => {
    // Arrange
    const error = errors.unauthorizedError();
    jest.spyOn(repositories, "findUserById").mockResolvedValue(null);
    jest.spyOn(rules, "ensureUserExists").mockImplementation(() => {
      throw error;
    });

    // Act & Assert
    await expect(services.getCurrentUser("user-1", 0)).rejects.toBe(error);
  });

  it("vérifie le refresh token, charge l’utilisateur puis réémet une session", async () => {
    // Arrange
    const user = buildUser();
    const payload = { userId: user.id, tokenVersion: 0, type: "refresh" };
    const session = {
      accessToken: "new-access",
      refreshToken: "new-refresh",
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
    const issue = jest.spyOn(helpers, "issueSession").mockReturnValue(session);

    // Act
    const result = await services.refreshSession("old-refresh");

    // Assert
    expect(verify).toHaveBeenCalledWith("old-refresh");
    expect(find).toHaveBeenCalledWith(user.id, views.USER_AUTH_VIEW);
    expect(userExists).toHaveBeenCalledWith(user);
    expect(tokenVersion).toHaveBeenCalledWith(user, payload.tokenVersion);
    expect(issue).toHaveBeenCalledWith(user);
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
    const issue = jest.spyOn(helpers, "issueSession");

    // Act
    const promise = services.refreshSession("bad-refresh");

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(find).not.toHaveBeenCalled();
    expect(issue).not.toHaveBeenCalled();
  });

  it("résout l'utilisateur puis incrémente sa version de jetons à la déconnexion", async () => {
    // Arrange
    const user = buildUser();
    const tokens = { accessToken: "access", refreshToken: "refresh" };
    const resolve = jest
      .spyOn(helpers, "resolveLogoutUser")
      .mockResolvedValue(user);
    const increment = jest
      .spyOn(repositories, "incrementTokenVersion")
      .mockResolvedValue(1);

    // Act
    await services.logoutUser(tokens);

    // Assert
    expect(resolve).toHaveBeenCalledWith(tokens);
    expect(increment).toHaveBeenCalledWith(user.id);
  });

  it("propage l'erreur de déconnexion", async () => {
    // Arrange
    const error = errors.unauthorizedError();
    jest.spyOn(helpers, "resolveLogoutUser").mockRejectedValue(error);
    const increment = jest.spyOn(repositories, "incrementTokenVersion");

    // Act
    const promise = services.logoutUser({
      accessToken: null,
      refreshToken: null,
    });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(increment).not.toHaveBeenCalled();
  });
});
