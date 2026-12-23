const jwt = require("jsonwebtoken");
const middlewares = require("../../../src/middlewares");
const config = require("../../../src/config");
const { ROLE } = require("../../../src/constants");
const errors = require("../../../src/errors");

describe("middlewares/auth.middleware", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("authenticate", () => {
    const signAccessToken = (payload = {}, options = {}) =>
      jwt.sign(
        {
          userId: "user-1",
          sessionId: "session-1",
          tokenVersion: 2,
          type: "access",
          ...payload,
        },
        config.jwt.accessSecret,
        { expiresIn: "15m", ...options },
      );

    it("vérifie le Bearer token et attache le payload décodé", async () => {
      // Arrange
      const token = signAccessToken();
      const req = { headers: { authorization: `Bearer ${token}` } };
      const next = jest.fn();

      // Act
      await middlewares.authenticate(req, {}, next);

      // Assert
      expect(req.user).toEqual({
        userId: "user-1",
        sessionId: "session-1",
        tokenVersion: 2,
        type: "access",
      });
      expect(next).toHaveBeenCalledWith();
    });

    it.each([
      ["en-tête absent", {}],
      ["format non Bearer", { authorization: "Basic abc" }],
      ["jeton mal formé", { authorization: "Bearer bad" }],
    ])(
      "transmet TOKEN_INVALID_OR_EXPIRED quand %s",
      async (_label, headers) => {
        // Arrange
        const req = { headers };
        const next = jest.fn();

        // Act
        await middlewares.authenticate(req, {}, next);

        // Assert
        const error = next.mock.calls[0][0];
        expect(error).toBeInstanceOf(errors.AppError);
        expect(error.statusCode).toBe(401);
        expect(error.errorCode).toBe(
          errors.ERROR_CODES.TOKEN_INVALID_OR_EXPIRED,
        );
        expect(req.user).toBeUndefined();
      },
    );

    it("transmet TOKEN_INVALID_OR_EXPIRED pour un jeton expiré", async () => {
      // Arrange
      const token = signAccessToken({}, { expiresIn: -10 });
      const req = { headers: { authorization: `Bearer ${token}` } };
      const next = jest.fn();

      // Act
      await middlewares.authenticate(req, {}, next);

      // Assert
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(401);
      expect(error.errorCode).toBe(errors.ERROR_CODES.TOKEN_INVALID_OR_EXPIRED);
      expect(req.user).toBeUndefined();
    });

    it.each(["userId", "sessionId", "tokenVersion", "type"])(
      "transmet TOKEN_INVALID_OR_EXPIRED si le champ %s manque",
      async (field) => {
        // Arrange
        const payload = {
          userId: "user-1",
          sessionId: "session-1",
          tokenVersion: 2,
          type: "access",
        };
        delete payload[field];
        const token = jwt.sign(payload, config.jwt.accessSecret);
        const req = { headers: { authorization: `Bearer ${token}` } };
        const next = jest.fn();

        // Act
        await middlewares.authenticate(req, {}, next);

        // Assert
        const error = next.mock.calls[0][0];
        expect(error.statusCode).toBe(401);
        expect(error.errorCode).toBe(
          errors.ERROR_CODES.TOKEN_INVALID_OR_EXPIRED,
        );
        expect(req.user).toBeUndefined();
      },
    );

    it("transmet INVALID_TOKEN_TYPE pour un refresh token", async () => {
      // Arrange
      const token = signAccessToken({ type: "refresh" });
      const req = { headers: { authorization: `Bearer ${token}` } };
      const next = jest.fn();

      // Act
      await middlewares.authenticate(req, {}, next);

      // Assert
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(401);
      expect(error.errorCode).toBe(errors.ERROR_CODES.INVALID_TOKEN_TYPE);
      expect(req.user).toBeUndefined();
    });
  });

  describe("authorize", () => {
    it("laisse passer un rôle autorisé", () => {
      // Arrange
      const req = { currentUser: { role: ROLE.ADMIN } };
      const next = jest.fn();

      // Act
      middlewares.authorize(ROLE.ADMIN, ROLE.LIBRARIAN)(req, {}, next);

      // Assert
      expect(next).toHaveBeenCalledWith();
    });

    it("transmet FORBIDDEN pour un rôle non autorisé", () => {
      // Arrange
      const req = { currentUser: { role: ROLE.LIBRARIAN } };
      const next = jest.fn();

      // Act
      middlewares.authorize(ROLE.ADMIN)(req, {}, next);

      // Assert
      const error = next.mock.calls[0][0];
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(403);
      expect(error.errorCode).toBe(errors.ERROR_CODES.FORBIDDEN);
    });

    it("transmet UNAUTHORIZED si authenticate n’a pas attaché d’utilisateur", () => {
      // Arrange
      const req = {};
      const next = jest.fn();

      // Act
      middlewares.authorize(ROLE.ADMIN)(req, {}, next);

      // Assert
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(401);
      expect(error.errorCode).toBe(errors.ERROR_CODES.UNAUTHORIZED);
    });
  });
});
