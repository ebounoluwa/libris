const middlewares = require("../../../src/middlewares");
const repositories = require("../../../src/repositories");
const helpers = require("../../../src/helpers");
const views = require("../../../src/views");
const errors = require("../../../src/errors");

describe("middlewares/session.middleware", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("verifyUserExists", () => {
    const user = {
      id: "user-1",
      name: "Alice",
      email: "alice@example.com",
      role: "LIBRARIAN",
      emailVerified: true,
      tokenVersion: 2,
    };

    it("charge l'utilisateur, vérifie tokenVersion et attache sa projection publique", async () => {
      // Arrange
      const find = jest
        .spyOn(repositories, "findUserById")
        .mockResolvedValue(user);
      const req = { user: { userId: "user-1", tokenVersion: 2 } };
      const next = jest.fn();

      // Act
      await middlewares.verifyUserExists(req, {}, next);

      // Assert
      expect(find).toHaveBeenCalledWith("user-1", views.USER_SESSION_VIEW);
      expect(req.currentUser).toEqual({
        id: "user-1",
        name: "Alice",
        email: "alice@example.com",
        role: "LIBRARIAN",
        emailVerified: true,
      });
      expect(req.currentUser).not.toHaveProperty("tokenVersion");
      expect(next).toHaveBeenCalledWith();
    });

    it("transmet UNAUTHORIZED si l'utilisateur est introuvable", async () => {
      // Arrange
      jest.spyOn(repositories, "findUserById").mockResolvedValue(null);
      const req = { user: { userId: "user-1", tokenVersion: 2 } };
      const next = jest.fn();

      // Act
      await middlewares.verifyUserExists(req, {}, next);

      // Assert
      const error = next.mock.calls[0][0];
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(401);
      expect(error.errorCode).toBe(errors.ERROR_CODES.UNAUTHORIZED);
      expect(req.currentUser).toBeUndefined();
    });

    it("transmet TOKEN_VERSION_MISMATCH si la version des jetons diffère", async () => {
      // Arrange
      jest.spyOn(repositories, "findUserById").mockResolvedValue(user);
      const req = { user: { userId: "user-1", tokenVersion: 1 } };
      const next = jest.fn();

      // Act
      await middlewares.verifyUserExists(req, {}, next);

      // Assert
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(401);
      expect(error.errorCode).toBe(errors.ERROR_CODES.TOKEN_VERSION_MISMATCH);
      expect(req.currentUser).toBeUndefined();
    });
  });

  describe("verifySession", () => {
    it("attache la session active et poursuit", async () => {
      // Arrange
      const userSession = { id: "session-row-1", revokedAt: null };
      const find = jest
        .spyOn(helpers, "findActiveSession")
        .mockResolvedValue(userSession);
      const req = { user: { sessionId: "session-id" } };
      const next = jest.fn();

      // Act
      await middlewares.verifySession(req, {}, next);

      // Assert
      expect(find).toHaveBeenCalledWith("session-id");
      expect(req.currentSession).toBe(userSession);
      expect(next).toHaveBeenCalledWith();
    });

    it("transmet l'erreur de session inactive", async () => {
      // Arrange
      const error = errors.sessionExpiredError();
      jest.spyOn(helpers, "findActiveSession").mockRejectedValue(error);
      const req = { user: { sessionId: "session-id" } };
      const next = jest.fn();

      // Act
      await middlewares.verifySession(req, {}, next);

      // Assert
      expect(next).toHaveBeenCalledWith(error);
      expect(req.currentSession).toBeUndefined();
    });
  });
});
