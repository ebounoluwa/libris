const middlewares = require("../../../src/middlewares");
const repositories = require("../../../src/repositories");
const utils = require("../../../src/utils");
const errors = require("../../../src/errors");

describe("middlewares/session.middleware", () => {
  const activeSession = {
    id: "session-row-1",
    sessionIdHash: "session-hash",
    expiresAt: new Date("2999-01-01T00:00:00.000Z"),
    revokedAt: null,
  };

  const prepareSession = (userSession) => {
    jest.spyOn(utils, "hashSha256").mockReturnValue("session-hash");
    jest
      .spyOn(repositories, "findSessionBySessionId")
      .mockResolvedValue(userSession);
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("verifySession", () => {
    it("retrouve la session par son hash et l'attache à la requête", async () => {
      // Arrange
      prepareSession(activeSession);
      const req = { user: { sessionId: "session-id" } };
      const next = jest.fn();

      // Act
      await middlewares.verifySession(req, {}, next);

      // Assert
      expect(utils.hashSha256).toHaveBeenCalledWith("session-id");
      expect(repositories.findSessionBySessionId).toHaveBeenCalledWith(
        "session-hash",
      );
      expect(req.currentSession).toBe(activeSession);
      expect(next).toHaveBeenCalledWith();
    });

    it("transmet SESSION_NOT_FOUND si la session est absente", async () => {
      // Arrange
      prepareSession(null);
      const req = { user: { sessionId: "session-id" } };
      const next = jest.fn();

      // Act
      await middlewares.verifySession(req, {}, next);

      // Assert
      const error = next.mock.calls[0][0];
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(401);
      expect(error.errorCode).toBe(errors.ERROR_CODES.SESSION_NOT_FOUND);
      expect(req.currentSession).toBeUndefined();
    });

    it("transmet SESSION_EXPIRED si la session est expirée", async () => {
      // Arrange
      prepareSession({
        ...activeSession,
        expiresAt: new Date("2020-01-01T00:00:00.000Z"),
      });
      const req = { user: { sessionId: "session-id" } };
      const next = jest.fn();

      // Act
      await middlewares.verifySession(req, {}, next);

      // Assert
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(401);
      expect(error.errorCode).toBe(errors.ERROR_CODES.SESSION_EXPIRED);
      expect(req.currentSession).toBeUndefined();
    });

    it("transmet SESSION_REVOKED si la session est révoquée", async () => {
      // Arrange
      prepareSession({
        ...activeSession,
        revokedAt: new Date("2026-12-22T12:00:00.000Z"),
      });
      const req = { user: { sessionId: "session-id" } };
      const next = jest.fn();

      // Act
      await middlewares.verifySession(req, {}, next);

      // Assert
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(401);
      expect(error.errorCode).toBe(errors.ERROR_CODES.SESSION_REVOKED);
      expect(req.currentSession).toBeUndefined();
    });
  });
});
