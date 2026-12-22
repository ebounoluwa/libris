const middlewares = require("../../../src/middlewares");
const helpers = require("../../../src/helpers");
const errors = require("../../../src/errors");

describe("middlewares/session.middleware", () => {
  afterEach(() => {
    jest.restoreAllMocks();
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
