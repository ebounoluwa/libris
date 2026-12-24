const request = require("supertest");
const argon2 = require("argon2");
const jwt = require("jsonwebtoken");

const app = require("../../src/app");
const config = require("../../src/config");
const repositories = require("../../src/repositories");
const { ROLE, OTP_PURPOSE } = require("../../src/constants");
const utils = require("../../src/utils");
const { prisma } = require("../../lib/prisma");
const {
  uniqueEmail,
  buildRegisterPayload,
} = require("../fixtures/users.fixture");
const { deleteUsers } = require("../helpers/db.helper");
const fakeProvider = require("../fakes/fake.provider");

const register = (overrides = {}) =>
  request(app)
    .post("/api/v1/auth/register")
    .send(buildRegisterPayload(overrides));
const verifyEmail = (payload) =>
  request(app).post("/api/v1/auth/verify-email").send(payload);
const resendOtp = (payload) =>
  request(app).post("/api/v1/auth/resend-otp").send(payload);
const forgotPassword = (payload) =>
  request(app).post("/api/v1/auth/forgot-password").send(payload);
const verifyResetCode = (payload) =>
  request(app).post("/api/v1/auth/verify-reset-code").send(payload);
const resetPassword = (payload) =>
  request(app).post("/api/v1/auth/reset-password").send(payload);

const extractLastVerificationCode = () => {
  const emailSent = fakeProvider.sent[fakeProvider.sent.length - 1];
  return emailSent.html.match(/>(\d{6})<\/p>/)[1];
};

const extractLastResetCode = () => {
  const emailSent = fakeProvider.sent[fakeProvider.sent.length - 1];
  return emailSent.html.match(/>(\d{6})<\/p>/)[1];
};

describe("API intégration (Neon dev)", () => {
  const createdIds = [];

  const cleanup = async () => {
    await deleteUsers(createdIds);
  };

  const registerVerifiedUser = async (overrides = {}) => {
    const email = overrides.email || uniqueEmail();
    const registered = await register({ ...overrides, email });
    createdIds.push(registered.body.data.id);

    const code = extractLastVerificationCode();
    await verifyEmail({ email, code });

    return { ...registered.body.data, emailVerified: true };
  };

  const login = (payload) =>
    request(app).post("/api/v1/auth/login").send(payload);
  const getMe = (token) => {
    const req = request(app).get("/api/v1/auth/me");
    return token ? req.set("Authorization", `Bearer ${token}`) : req;
  };

  const extractRefreshCookie = (res) => {
    const cookie = res.headers["set-cookie"].find((value) =>
      value.startsWith(`${config.jwt.refreshCookieName}=`),
    );

    return cookie.split(";")[0];
  };

  const extractRefreshToken = (res) => {
    const pair = extractRefreshCookie(res);

    return decodeURIComponent(
      pair.slice(`${config.jwt.refreshCookieName}=`.length),
    );
  };

  const refresh = (cookie) => {
    const req = request(app).post("/api/v1/auth/refresh");
    return cookie ? req.set("Cookie", cookie) : req;
  };

  const logout = ({ accessToken, cookie } = {}) => {
    const req = request(app).post("/api/v1/auth/logout");

    if (accessToken) {
      req.set("Authorization", `Bearer ${accessToken}`);
    }

    if (cookie) {
      req.set("Cookie", cookie);
    }

    return req;
  };

  const changePassword = (payload, accessToken) => {
    const req = request(app).post("/api/v1/auth/change-password").send(payload);

    if (accessToken) {
      req.set("Authorization", `Bearer ${accessToken}`);
    }

    return req;
  };

  const establishSession = async (overrides = {}) => {
    const user = await registerVerifiedUser(overrides);
    const logged = await login({ email: user.email, password: "Secret123!" });

    return {
      user,
      accessToken: logged.body.data.accessToken,
      refreshCookie: extractRefreshCookie(logged),
    };
  };

  beforeEach(() => {
    fakeProvider.reset();
  });

  afterEach(cleanup);

  afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  it("crée un utilisateur et renvoie la projection publique", async () => {
    // Arrange
    const email = uniqueEmail();

    // Act
    const res = await register({ email });

    // Assert
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      success: true,
      statusCode: 201,
      data: { email, name: "Alice" },
    });
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data).not.toHaveProperty("passwordHash");
    createdIds.push(res.body.data.id);
  });

  it("génère et envoie un code de vérification email à l’inscription", async () => {
    // Arrange
    const email = uniqueEmail();

    // Act
    const res = await register({ email });
    createdIds.push(res.body.data.id);

    // Assert
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      success: true,
      statusCode: 201,
      data: { email },
    });
    expect(res.body.data).not.toHaveProperty("verificationCode");

    const otp = await prisma.otpCode.findFirst({
      where: { userId: res.body.data.id },
    });
    expect(otp).not.toBeNull();
    expect(otp).toMatchObject({
      purpose: OTP_PURPOSE.EMAIL_VERIFICATION,
      attempts: 0,
      consumedAt: null,
    });
    expect(otp.expiresAt.getTime()).toBeGreaterThan(Date.now());

    expect(fakeProvider.sent).toHaveLength(1);
    const emailSent = fakeProvider.sent[0];
    expect(emailSent.to).toBe(email);
    expect(emailSent.subject).toBe("Votre code de vérification");

    const match = emailSent.html.match(/>(\d{6})<\/p>/);
    expect(match).not.toBeNull();
    const code = match[1];
    expect(otp.codeHash).not.toBe(code);
    await expect(argon2.verify(otp.codeHash, code)).resolves.toBe(true);
  });

  it("conserve la réponse 201 si l’envoi de l’email échoue", async () => {
    // Arrange
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest
      .spyOn(fakeProvider, "sendMail")
      .mockRejectedValue(new Error("smtp down"));

    // Act
    const res = await register({ email: uniqueEmail() });
    createdIds.push(res.body.data.id);

    // Assert
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      success: true,
      statusCode: 201,
    });
    expect(res.body).not.toHaveProperty("emailSent");
  });

  it("refuse un email déjà utilisé (409)", async () => {
    // Arrange
    const email = uniqueEmail();
    const first = await register({ email });
    createdIds.push(first.body.data.id);

    // Act
    const res = await register({ email, name: "Bob" });

    // Assert
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ success: false, statusCode: 409 });
  });

  it("refuse un mot de passe sans complexité suffisante (400)", async () => {
    // Act
    const res = await register({ email: uniqueEmail(), password: "secret123" });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      success: false,
      statusCode: 400,
      message:
        "Le mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.",
    });
  });

  it("refuse un payload invalide (400)", async () => {
    // Act
    const res = await register({
      name: "A",
      email: "pas-un-email",
      password: "123",
    });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(400);
  });

  it("renvoie 500 si une dépendance échoue", async () => {
    // Arrange
    jest.spyOn(repositories, "createUser").mockRejectedValue(new Error("boom"));

    // Act
    const res = await register({ email: uniqueEmail() });

    // Assert
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({
      success: false,
      statusCode: 500,
      data: null,
    });
  });

  describe("POST /api/v1/auth/verify-email", () => {
    it("vérifie l’email avec le code reçu et consomme le code (200)", async () => {
      // Arrange
      const email = uniqueEmail();
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      const code = extractLastVerificationCode();

      // Act
      const res = await verifyEmail({ email, code });

      // Assert
      expect(registered.body.data.emailVerified).toBe(false);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: "Adresse email vérifiée avec succès.",
        data: { id: registered.body.data.id, email, emailVerified: true },
      });
      expect(res.body.data).not.toHaveProperty("passwordHash");

      const user = await prisma.user.findUnique({ where: { email } });
      const otp = await prisma.otpCode.findFirst({
        where: { userId: registered.body.data.id },
      });
      expect(user.emailVerified).toBe(true);
      expect(otp.consumedAt).not.toBeNull();
    });

    it("refuse un code incorrect et incrémente les tentatives (400)", async () => {
      // Arrange
      const email = uniqueEmail();
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      const code = extractLastVerificationCode();
      const wrongCode = code === "000000" ? "111111" : "000000";

      // Act
      const res = await verifyEmail({ email, code: wrongCode });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Code de vérification invalide.",
        data: { requiresNewCode: false },
      });
      expect(res.body).not.toHaveProperty("errorCode");

      const user = await prisma.user.findUnique({ where: { email } });
      const otp = await prisma.otpCode.findFirst({
        where: { userId: registered.body.data.id },
      });
      expect(user.emailVerified).toBe(false);
      expect(otp.attempts).toBe(1);
      expect(otp.consumedAt).toBeNull();
    });

    it("refuse un email inconnu (401)", async () => {
      // Act
      const res = await verifyEmail({ email: uniqueEmail(), code: "001234" });

      // Assert
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 401,
        message: "Utilisateur introuvable.",
      });
    });

    it("refuse un code expiré (400)", async () => {
      // Arrange
      const email = uniqueEmail();
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      const code = extractLastVerificationCode();
      await prisma.otpCode.updateMany({
        where: { userId: registered.body.data.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      // Act
      const res = await verifyEmail({ email, code });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Code de vérification expiré.",
        data: { requiresNewCode: true },
      });

      const user = await prisma.user.findUnique({ where: { email } });
      expect(user.emailVerified).toBe(false);
    });

    it("refuse après le nombre maximal de tentatives (429)", async () => {
      // Arrange
      const config = require("../../src/config");
      const email = uniqueEmail();
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      await prisma.otpCode.updateMany({
        where: { userId: registered.body.data.id },
        data: { attempts: config.otp.maxAttempts - 1 },
      });

      // Act
      const res = await verifyEmail({ email, code: "000000" });

      // Assert
      expect(res.status).toBe(429);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 429,
        message: "Nombre maximal de tentatives de vérification atteint.",
        data: { requiresNewCode: true },
      });
    });

    it("refuse un code déjà consommé (400)", async () => {
      // Arrange
      const email = uniqueEmail();
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      const code = extractLastVerificationCode();
      await verifyEmail({ email, code });

      // Act
      const res = await verifyEmail({ email, code });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Code de vérification invalide.",
        data: { requiresNewCode: true },
      });
    });

    it("refuse un payload invalide (400)", async () => {
      // Act
      const res = await verifyEmail({ email: "pas-un-email", code: "12" });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ success: false, statusCode: 400 });
    });
  });

  describe("POST /api/v1/auth/resend-otp", () => {
    const genericMessage =
      "Si un compte non vérifié existe pour cette adresse, un nouveau code de vérification a été envoyé.";

    it("invalide l’ancien code et envoie un nouveau code pour un compte non vérifié (200)", async () => {
      // Arrange
      const email = uniqueEmail();
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      const oldCode = extractLastVerificationCode();

      // Act
      const res = await resendOtp({ email });

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        statusCode: 200,
        message: genericMessage,
        data: null,
      });
      expect(fakeProvider.sent).toHaveLength(2);

      const otps = await prisma.otpCode.findMany({
        where: { userId: registered.body.data.id },
        orderBy: { createdAt: "asc" },
      });
      expect(otps).toHaveLength(2);
      expect(otps[0].consumedAt).not.toBeNull();
      expect(otps[1].consumedAt).toBeNull();
      expect(otps[0].id).not.toBe(otps[1].id);

      const newCode = extractLastVerificationCode();
      const verification = await verifyEmail({ email, code: newCode });

      expect(verification.status).toBe(200);
      expect(oldCode).toHaveLength(6);
    });

    it("répond de façon générique pour un email inconnu sans envoyer d’email (200)", async () => {
      // Act
      const res = await resendOtp({ email: uniqueEmail() });

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        statusCode: 200,
        message: genericMessage,
        data: null,
      });
      expect(fakeProvider.sent).toHaveLength(0);
    });

    it("répond de façon générique pour un compte déjà vérifié sans nouvel email (200)", async () => {
      // Arrange
      const email = uniqueEmail();
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      const code = extractLastVerificationCode();
      await verifyEmail({ email, code });
      fakeProvider.reset();

      // Act
      const res = await resendOtp({ email });

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: genericMessage,
        data: null,
      });
      expect(fakeProvider.sent).toHaveLength(0);

      const otps = await prisma.otpCode.findMany({
        where: { userId: registered.body.data.id },
      });
      expect(otps).toHaveLength(1);
    });

    it("refuse un payload invalide (400)", async () => {
      // Act
      const res = await resendOtp({ email: "pas-un-email" });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ success: false, statusCode: 400 });
    });
  });

  describe("POST /api/v1/auth/login", () => {
    it("connecte un compte vérifié, renvoie un access token et pose un cookie refresh httpOnly", async () => {
      // Arrange
      const user = await registerVerifiedUser({ email: uniqueEmail("login") });
      fakeProvider.reset();

      // Act
      const res = await login({ email: user.email, password: "Secret123!" });

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: "Connexion réussie.",
        data: {
          accessToken: expect.any(String),
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: ROLE.LIBRARIAN,
            emailVerified: true,
          },
        },
      });
      expect(res.body.data).not.toHaveProperty("refreshToken");
      expect(res.body.data.user).not.toHaveProperty("passwordHash");
      expect(res.body.data.user).not.toHaveProperty("tokenVersion");

      const accessPayload = jwt.verify(
        res.body.data.accessToken,
        config.jwt.accessSecret,
      );
      expect(accessPayload).toMatchObject({
        userId: user.id,
        tokenVersion: 0,
        type: "access",
      });
      expect(typeof accessPayload.sessionId).toBe("string");

      const refreshCookie = res.headers["set-cookie"].find((cookie) =>
        cookie.startsWith(`${config.jwt.refreshCookieName}=`),
      );
      expect(refreshCookie).toBeDefined();
      expect(refreshCookie).toContain("HttpOnly");
      expect(refreshCookie).toContain("Path=/api/v1/auth");
      expect(refreshCookie).toContain("SameSite=Lax");
      expect(
        jwt.verify(extractRefreshToken(res), config.jwt.refreshSecret),
      ).toMatchObject({
        userId: user.id,
        sessionId: accessPayload.sessionId,
        tokenVersion: 0,
        type: "refresh",
      });

      const userSession = await prisma.userSession.findUnique({
        where: { sessionIdHash: utils.hashInSha(accessPayload.sessionId) },
      });
      expect(userSession).toMatchObject({
        userId: user.id,
        revokedAt: null,
      });
      expect(userSession.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it("refuse un email inconnu et un mot de passe incorrect avec la même erreur (401)", async () => {
      // Arrange
      const user = await registerVerifiedUser({ email: uniqueEmail("login") });

      // Act
      const unknown = await login({
        email: uniqueEmail("unknown"),
        password: "Secret123!",
      });
      const wrongPassword = await login({
        email: user.email,
        password: "mauvais-mot-de-passe",
      });

      // Assert
      for (const res of [unknown, wrongPassword]) {
        expect(res.status).toBe(401);
        expect(res.body).toMatchObject({
          success: false,
          statusCode: 401,
          message: "Email ou mot de passe incorrect.",
          data: null,
        });
      }
    });

    it("refuse la connexion d’un compte non vérifié (403)", async () => {
      // Arrange
      const email = uniqueEmail("login");
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);

      // Act
      const res = await login({ email, password: "Secret123!" });

      // Assert
      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 403,
        data: null,
      });
      expect(res.headers["set-cookie"]).toBeUndefined();
    });

    it("refuse un payload invalide (400)", async () => {
      // Act
      const res = await login({ email: "pas-un-email", password: "" });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ success: false, statusCode: 400 });
    });
  });

  describe("POST /api/v1/auth/change-password", () => {
    const payload = {
      currentPassword: "Secret123!",
      newPassword: "Nouveau123!",
    };

    it("change le mot de passe, révoque toutes les sessions et efface le cookie (200)", async () => {
      // Arrange
      const session = await establishSession({
        email: uniqueEmail("change-password"),
      });
      const secondLogin = await login({
        email: session.user.email,
        password: "Secret123!",
      });
      expect(secondLogin.status).toBe(200);

      // Act
      const res = await changePassword(payload, session.accessToken);
      const meAfter = await getMe(session.accessToken);
      const refreshAfter = await refresh(session.refreshCookie);
      const oldLogin = await login({
        email: session.user.email,
        password: payload.currentPassword,
      });

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        statusCode: 200,
        message: "Mot de passe modifié avec succès. Veuillez vous reconnecter.",
        data: null,
      });

      const clearedCookie = res.headers["set-cookie"].find((cookie) =>
        cookie.startsWith(`${config.jwt.refreshCookieName}=`),
      );
      expect(clearedCookie).toContain(`${config.jwt.refreshCookieName}=;`);
      expect(clearedCookie).toContain("Path=/api/v1/auth");
      expect(clearedCookie).toContain("HttpOnly");

      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
      });
      expect(user.tokenVersion).toBe(1);
      expect(await argon2.verify(user.passwordHash, payload.newPassword)).toBe(
        true,
      );
      expect(
        await argon2.verify(user.passwordHash, payload.currentPassword),
      ).toBe(false);

      const sessions = await prisma.userSession.findMany({
        where: { userId: session.user.id },
      });
      expect(sessions).toHaveLength(2);
      expect(sessions.every((item) => item.revokedAt !== null)).toBe(true);

      for (const rejected of [meAfter, refreshAfter]) {
        expect(rejected.status).toBe(401);
        expect(rejected.body).toMatchObject({
          success: false,
          statusCode: 401,
          message: "Session révoquée. Veuillez vous reconnecter.",
        });
      }

      expect(oldLogin.status).toBe(401);
      expect(oldLogin.body).toMatchObject({
        message: "Email ou mot de passe incorrect.",
      });

      const newLogin = await login({
        email: session.user.email,
        password: payload.newPassword,
      });
      expect(newLogin.status).toBe(200);
    });

    it("refuse un mot de passe actuel incorrect sans modifier le compte (400)", async () => {
      // Arrange
      const session = await establishSession({
        email: uniqueEmail("change-password"),
      });

      // Act
      const res = await changePassword(
        {
          currentPassword: "Mauvais123!",
          newPassword: "Nouveau123!",
        },
        session.accessToken,
      );

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Mot de passe actuel incorrect.",
        data: null,
      });

      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
      });
      expect(user.tokenVersion).toBe(0);
      expect(await argon2.verify(user.passwordHash, "Secret123!")).toBe(true);
    });

    it("refuse un nouveau mot de passe identique à l’actuel (400)", async () => {
      // Arrange
      const session = await establishSession({
        email: uniqueEmail("change-password"),
      });

      // Act
      const res = await changePassword(
        {
          currentPassword: "Secret123!",
          newPassword: "Secret123!",
        },
        session.accessToken,
      );

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message:
          "Le nouveau mot de passe doit être différent du mot de passe actuel.",
        data: null,
      });

      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
      });
      expect(user.tokenVersion).toBe(0);
    });

    it("refuse un corps invalide (400)", async () => {
      // Arrange
      const session = await establishSession({
        email: uniqueEmail("change-password"),
      });

      // Act
      const res = await changePassword(
        { currentPassword: "Secret123!", newPassword: "faible" },
        session.accessToken,
      );

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        data: null,
      });
    });

    it("refuse une requête non authentifiée (401)", async () => {
      // Act
      const res = await changePassword(payload);

      // Assert
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ success: false, statusCode: 401 });
    });
  });

  describe("POST /api/v1/auth/forgot-password, verify-reset-code et reset-password", () => {
    const genericForgotMessage =
      "Si un compte existe pour cette adresse, un email de réinitialisation a été envoyé.";

    it("répond de façon générique pour un email inconnu sans envoyer d’email (200)", async () => {
      // Act
      const res = await forgotPassword({ email: uniqueEmail("unknown-reset") });

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        statusCode: 200,
        message: genericForgotMessage,
        data: null,
      });
      expect(fakeProvider.sent).toHaveLength(0);
    });

    it("refuse un payload invalide sur les trois routes (400)", async () => {
      // Act
      const responses = [
        await forgotPassword({ email: "pas-un-email" }),
        await verifyResetCode({ email: "pas-un-email", code: "12" }),
        await resetPassword({ resetToken: "", newPassword: "123" }),
      ];

      // Assert
      for (const res of responses) {
        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({ success: false, statusCode: 400 });
      }
    });

    it("génère et envoie un code OTP PASSWORD_RESET pour un compte existant (200)", async () => {
      // Arrange
      const email = uniqueEmail("forgot-password");
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      await verifyEmail({ email, code: extractLastVerificationCode() });
      fakeProvider.reset();

      // Act
      const res = await forgotPassword({ email });

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        statusCode: 200,
        message: genericForgotMessage,
        data: null,
      });
      expect(fakeProvider.sent).toHaveLength(1);
      expect(fakeProvider.sent[0].to).toBe(email);
      expect(fakeProvider.sent[0].subject).toBe(
        "Réinitialisation de votre mot de passe",
      );

      const code = extractLastResetCode();
      const otps = await prisma.otpCode.findMany({
        where: {
          userId: registered.body.data.id,
          purpose: OTP_PURPOSE.PASSWORD_RESET,
        },
      });
      expect(otps).toHaveLength(1);
      expect(otps[0]).toMatchObject({ attempts: 0, consumedAt: null });
      expect(otps[0].expiresAt.getTime()).toBeGreaterThan(Date.now());
      expect(otps[0].codeHash).not.toBe(code);
      await expect(argon2.verify(otps[0].codeHash, code)).resolves.toBe(true);
    });

    it("vérifie le code, émet un jeton opaque haché puis réinitialise le mot de passe et révoque les sessions", async () => {
      // Arrange
      const session = await establishSession({
        email: uniqueEmail("reset-flow"),
      });
      fakeProvider.reset();
      const forgot = await forgotPassword({ email: session.user.email });
      expect(forgot.status).toBe(200);
      const code = extractLastResetCode();

      // Act — vérification du code OTP
      const verification = await verifyResetCode({
        email: session.user.email,
        code,
      });

      // Assert — seul le reset token est exposé
      expect(verification.status).toBe(200);
      expect(verification.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: "Code de réinitialisation vérifié.",
        data: { resetToken: expect.any(String) },
      });
      expect(Object.keys(verification.body.data)).toEqual(["resetToken"]);
      expect(verification.body.data.resetToken).toMatch(/^[0-9a-f]{64}$/);
      const resetToken = verification.body.data.resetToken;

      const storedToken = await prisma.passwordResetToken.findUnique({
        where: { tokenHash: utils.hashInSha(resetToken) },
      });
      expect(storedToken).toMatchObject({
        userId: session.user.id,
        tokenHash: utils.hashInSha(resetToken),
        usedAt: null,
      });
      expect(storedToken.tokenHash).not.toBe(resetToken);
      expect(storedToken.expiresAt.getTime()).toBeGreaterThan(Date.now());
      expect(storedToken.expiresAt.getTime()).toBeLessThanOrEqual(
        Date.now() + config.passwordReset.tokenTtlMinutes * 60 * 1000,
      );

      const resetOtp = await prisma.otpCode.findFirst({
        where: {
          userId: session.user.id,
          purpose: OTP_PURPOSE.PASSWORD_RESET,
        },
      });
      expect(resetOtp.consumedAt).not.toBeNull();

      // Act — réinitialisation du mot de passe
      const reset = await resetPassword({
        resetToken,
        newPassword: "Nouveau123!",
      });

      // Assert — cookie effacé et transaction appliquée
      expect(reset.status).toBe(200);
      expect(reset.body).toEqual({
        success: true,
        statusCode: 200,
        message:
          "Mot de passe réinitialisé avec succès. Veuillez vous reconnecter.",
        data: null,
      });
      const clearedCookie = reset.headers["set-cookie"].find((cookie) =>
        cookie.startsWith(`${config.jwt.refreshCookieName}=`),
      );
      expect(clearedCookie).toContain("Path=/api/v1/auth");
      expect(clearedCookie).toMatch(/Expires=Thu, 01 Jan 1970/);

      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
      });
      expect(user.tokenVersion).toBe(1);
      const sessions = await prisma.userSession.findMany({
        where: { userId: session.user.id },
      });
      expect(sessions.length).toBeGreaterThan(0);
      expect(sessions.every((item) => item.revokedAt !== null)).toBe(true);

      const consumedToken = await prisma.passwordResetToken.findUnique({
        where: { tokenHash: utils.hashInSha(resetToken) },
      });
      expect(consumedToken.usedAt).not.toBeNull();

      const oldAccess = await getMe(session.accessToken);
      expect(oldAccess.status).toBe(401);
      const oldLogin = await login({
        email: session.user.email,
        password: "Secret123!",
      });
      expect(oldLogin.status).toBe(401);
      const newLogin = await login({
        email: session.user.email,
        password: "Nouveau123!",
      });
      expect(newLogin.status).toBe(200);

      // Act — rejeu du même jeton
      const replay = await resetPassword({
        resetToken,
        newPassword: "Autre123!",
      });

      // Assert — jeton à usage unique refusé sans errorCode global
      expect(replay.status).toBe(400);
      expect(replay.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Lien de réinitialisation invalide ou expiré.",
        data: { requiresNewCode: true },
      });
      expect(replay.body).not.toHaveProperty("errorCode");
    });

    it("refuse la vérification d’un email inconnu avec INVALID_OTP (400)", async () => {
      // Act
      const res = await verifyResetCode({
        email: uniqueEmail("unknown-reset-verify"),
        code: "001234",
      });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Code de vérification invalide.",
        data: { requiresNewCode: true },
      });
    });

    it("refuse un code incorrect, incrémente les tentatives et n’émet aucun jeton (400)", async () => {
      // Arrange
      const email = uniqueEmail("reset-wrong-code");
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      await verifyEmail({ email, code: extractLastVerificationCode() });
      fakeProvider.reset();
      await forgotPassword({ email });
      const code = extractLastResetCode();
      const wrongCode = code === "000000" ? "111111" : "000000";

      // Act
      const res = await verifyResetCode({ email, code: wrongCode });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Code de vérification invalide.",
        data: { requiresNewCode: false },
      });

      const otp = await prisma.otpCode.findFirst({
        where: {
          userId: registered.body.data.id,
          purpose: OTP_PURPOSE.PASSWORD_RESET,
        },
      });
      expect(otp).toMatchObject({ attempts: 1, consumedAt: null });
      const tokens = await prisma.passwordResetToken.count({
        where: { userId: registered.body.data.id },
      });
      expect(tokens).toBe(0);
    });

    it("refuse un code expiré avec requiresNewCode (400)", async () => {
      // Arrange
      const email = uniqueEmail("reset-expired-code");
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      await verifyEmail({ email, code: extractLastVerificationCode() });
      fakeProvider.reset();
      await forgotPassword({ email });
      const code = extractLastResetCode();
      await prisma.otpCode.updateMany({
        where: {
          userId: registered.body.data.id,
          purpose: OTP_PURPOSE.PASSWORD_RESET,
        },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      // Act
      const res = await verifyResetCode({ email, code });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Code de vérification expiré.",
        data: { requiresNewCode: true },
      });
      const tokens = await prisma.passwordResetToken.count({
        where: { userId: registered.body.data.id },
      });
      expect(tokens).toBe(0);
    });

    it("refuse après le nombre maximal de tentatives avec requiresNewCode (429)", async () => {
      // Arrange
      const email = uniqueEmail("reset-max-attempts");
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      await verifyEmail({ email, code: extractLastVerificationCode() });
      fakeProvider.reset();
      await forgotPassword({ email });
      const code = extractLastResetCode();
      const wrongCode = code === "000000" ? "111111" : "000000";
      await prisma.otpCode.updateMany({
        where: {
          userId: registered.body.data.id,
          purpose: OTP_PURPOSE.PASSWORD_RESET,
        },
        data: { attempts: config.otp.maxAttempts - 1 },
      });

      // Act
      const res = await verifyResetCode({ email, code: wrongCode });

      // Assert
      expect(res.status).toBe(429);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 429,
        message: "Nombre maximal de tentatives de vérification atteint.",
        data: { requiresNewCode: true },
      });
    });

    it("invalide l’ancien jeton de réinitialisation lors d’une nouvelle demande", async () => {
      // Arrange
      const email = uniqueEmail("reset-invalidate");
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      await verifyEmail({ email, code: extractLastVerificationCode() });
      fakeProvider.reset();
      await forgotPassword({ email });
      const firstVerification = await verifyResetCode({
        email,
        code: extractLastResetCode(),
      });
      const firstToken = firstVerification.body.data.resetToken;
      const firstHash = utils.hashInSha(firstToken);

      // Act
      const secondForgot = await forgotPassword({ email });

      // Assert
      expect(secondForgot.status).toBe(200);
      const oldToken = await prisma.passwordResetToken.findUnique({
        where: { tokenHash: firstHash },
      });
      expect(oldToken.usedAt).not.toBeNull();

      const oldReset = await resetPassword({
        resetToken: firstToken,
        newPassword: "Nouveau123!",
      });
      expect(oldReset.status).toBe(400);
      expect(oldReset.body).toMatchObject({
        data: { requiresNewCode: true },
      });

      const activeOtps = await prisma.otpCode.findMany({
        where: {
          userId: registered.body.data.id,
          purpose: OTP_PURPOSE.PASSWORD_RESET,
          consumedAt: null,
        },
      });
      expect(activeOtps).toHaveLength(1);
    });

    it("refuse un jeton de réinitialisation expiré sans modifier le mot de passe (400)", async () => {
      // Arrange
      const email = uniqueEmail("reset-expired-token");
      const registered = await register({ email });
      createdIds.push(registered.body.data.id);
      await verifyEmail({ email, code: extractLastVerificationCode() });
      fakeProvider.reset();
      await forgotPassword({ email });
      const verification = await verifyResetCode({
        email,
        code: extractLastResetCode(),
      });
      const resetToken = verification.body.data.resetToken;
      await prisma.passwordResetToken.update({
        where: { tokenHash: utils.hashInSha(resetToken) },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      // Act
      const res = await resetPassword({
        resetToken,
        newPassword: "Nouveau123!",
      });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Lien de réinitialisation invalide ou expiré.",
        data: { requiresNewCode: true },
      });
      const oldLogin = await login({ email, password: "Secret123!" });
      expect(oldLogin.status).toBe(200);
      const user = await prisma.user.findUnique({
        where: { id: registered.body.data.id },
      });
      expect(user.tokenVersion).toBe(0);
    });
  });

  describe("GET /api/v1/auth/me", () => {
    it("renvoie l’utilisateur public avec un access token valide (200)", async () => {
      // Arrange
      const user = await registerVerifiedUser({ email: uniqueEmail("me") });
      const logged = await login({ email: user.email, password: "Secret123!" });

      // Act
      const res = await getMe(logged.body.data.accessToken);

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: "Profil récupéré avec succès.",
        data: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: ROLE.LIBRARIAN,
          emailVerified: true,
        },
      });
      expect(res.body.data).not.toHaveProperty("passwordHash");
      expect(res.body.data).not.toHaveProperty("tokenVersion");
    });

    it("refuse une requête sans access token ou avec un jeton invalide (401)", async () => {
      // Act
      const missing = await getMe();
      const invalid = await getMe("pas-un-jwt");

      // Assert
      for (const res of [missing, invalid]) {
        expect(res.status).toBe(401);
        expect(res.body).toMatchObject({
          success: false,
          statusCode: 401,
          data: null,
        });
      }
    });
  });

  describe("POST /api/v1/auth/refresh", () => {
    it("renvoie un nouvel access token avec le même sessionId sans reposer le cookie (200)", async () => {
      // Arrange
      const session = await establishSession({ email: uniqueEmail("refresh") });
      const refreshPayload = jwt.verify(
        decodeURIComponent(
          session.refreshCookie.slice(
            `${config.jwt.refreshCookieName}=`.length,
          ),
        ),
        config.jwt.refreshSecret,
      );

      // Act
      const res = await refresh(session.refreshCookie);

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: "Session rafraîchie avec succès.",
        data: {
          accessToken: expect.any(String),
          user: {
            id: session.user.id,
            email: session.user.email,
            role: ROLE.LIBRARIAN,
            emailVerified: true,
          },
        },
      });
      expect(res.body.data).not.toHaveProperty("refreshToken");
      expect(res.body.data.user).not.toHaveProperty("passwordHash");
      expect(
        jwt.verify(res.body.data.accessToken, config.jwt.accessSecret),
      ).toMatchObject({
        userId: session.user.id,
        sessionId: refreshPayload.sessionId,
        tokenVersion: 0,
        type: "access",
      });
      expect(res.headers["set-cookie"]).toBeUndefined();

      const sessions = await prisma.userSession.findMany({
        where: { userId: session.user.id },
      });
      expect(sessions).toHaveLength(1);
      expect(sessions[0].revokedAt).toBeNull();
    });

    it("refuse un cookie absent ou invalide (401)", async () => {
      // Act
      const missing = await refresh();
      const invalid = await refresh(
        `${config.jwt.refreshCookieName}=pas-un-jwt`,
      );

      // Assert
      for (const res of [missing, invalid]) {
        expect(res.status).toBe(401);
        expect(res.body).toMatchObject({
          success: false,
          statusCode: 401,
          data: null,
        });
      }
    });

    it("refuse un refresh token révoqué après déconnexion (401)", async () => {
      // Arrange
      const session = await establishSession({ email: uniqueEmail("refresh") });
      await logout({ accessToken: session.accessToken });

      // Act
      const res = await refresh(session.refreshCookie);

      // Assert
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ success: false, statusCode: 401 });
    });

    it("refuse un refresh token dont la session est expirée (401)", async () => {
      // Arrange
      const session = await establishSession({ email: uniqueEmail("refresh") });
      const refreshPayload = jwt.verify(
        decodeURIComponent(
          session.refreshCookie.slice(
            `${config.jwt.refreshCookieName}=`.length,
          ),
        ),
        config.jwt.refreshSecret,
      );
      await prisma.userSession.update({
        where: {
          sessionIdHash: utils.hashInSha(refreshPayload.sessionId),
        },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      // Act
      const res = await refresh(session.refreshCookie);

      // Assert
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ success: false, statusCode: 401 });
    });
  });

  describe("POST /api/v1/auth/logout", () => {
    it("révoque la session courante, efface le cookie et invalide les jetons associés (204)", async () => {
      // Arrange
      const session = await establishSession({ email: uniqueEmail("logout") });
      const accessPayload = jwt.verify(
        session.accessToken,
        config.jwt.accessSecret,
      );

      // Act
      const res = await logout({
        accessToken: session.accessToken,
        cookie: session.refreshCookie,
      });
      const meAfter = await getMe(session.accessToken);
      const refreshAfter = await refresh(session.refreshCookie);

      // Assert
      expect(res.status).toBe(204);
      expect(res.text).toBe("");

      const clearedCookie = res.headers["set-cookie"].find((cookie) =>
        cookie.startsWith(`${config.jwt.refreshCookieName}=`),
      );
      expect(clearedCookie).toContain(`${config.jwt.refreshCookieName}=;`);
      expect(clearedCookie).toContain("Path=/api/v1/auth");
      expect(clearedCookie).toContain("HttpOnly");

      for (const rejected of [meAfter, refreshAfter]) {
        expect(rejected.status).toBe(401);
        expect(rejected.body).toMatchObject({
          success: false,
          statusCode: 401,
        });
      }

      const userSession = await prisma.userSession.findUnique({
        where: { sessionIdHash: utils.hashInSha(accessPayload.sessionId) },
      });
      expect(userSession.revokedAt).not.toBeNull();

      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
      });
      expect(user.tokenVersion).toBe(0);
    });

    it("accepte une déconnexion avec le seul cookie refresh valide (204)", async () => {
      // Arrange
      const session = await establishSession({ email: uniqueEmail("logout") });
      const refreshPayload = jwt.verify(
        decodeURIComponent(
          session.refreshCookie.slice(
            `${config.jwt.refreshCookieName}=`.length,
          ),
        ),
        config.jwt.refreshSecret,
      );

      // Act
      const res = await logout({ cookie: session.refreshCookie });

      // Assert
      expect(res.status).toBe(204);
      const userSession = await prisma.userSession.findUnique({
        where: { sessionIdHash: utils.hashInSha(refreshPayload.sessionId) },
      });
      expect(userSession.revokedAt).not.toBeNull();

      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
      });
      expect(user.tokenVersion).toBe(0);
    });

    it("ne révoque que la session courante et laisse les autres sessions actives (204)", async () => {
      // Arrange
      const first = await establishSession({ email: uniqueEmail("logout") });
      const secondLogin = await login({
        email: first.user.email,
        password: "Secret123!",
      });
      const secondAccessToken = secondLogin.body.data.accessToken;

      // Act
      const res = await logout({ accessToken: first.accessToken });
      const firstMe = await getMe(first.accessToken);
      const secondMe = await getMe(secondAccessToken);

      // Assert
      expect(res.status).toBe(204);
      expect(firstMe.status).toBe(401);
      expect(secondMe.status).toBe(200);
    });

    it("refuse une déconnexion sans jeton valide (401)", async () => {
      // Act
      const res = await logout();

      // Assert
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ success: false, statusCode: 401 });
    });
  });

  describe("Rate limiting des routes publiques auth", () => {
    it("expose les en-têtes de rate limiting sur les routes publiques", async () => {
      // Act
      const responses = [
        { res: await register({ email: "pas-un-email" }), status: 400 },
        {
          res: await verifyEmail({ email: "pas-un-email", code: "12" }),
          status: 400,
        },
        { res: await resendOtp({ email: "pas-un-email" }), status: 400 },
        { res: await forgotPassword({ email: "pas-un-email" }), status: 400 },
        {
          res: await verifyResetCode({ email: "pas-un-email", code: "12" }),
          status: 400,
        },
        {
          res: await resetPassword({
            resetToken: "",
            newPassword: "123",
          }),
          status: 400,
        },
        {
          res: await login({ email: "pas-un-email", password: "" }),
          status: 400,
        },
        { res: await refresh(), status: 401 },
      ];

      // Assert
      for (const { res, status } of responses) {
        expect(res.status).toBe(status);
        expect(res.headers["ratelimit-policy"]).toEqual(expect.any(String));
        expect(res.headers.ratelimit).toEqual(expect.any(String));
      }
    });
  });
});
