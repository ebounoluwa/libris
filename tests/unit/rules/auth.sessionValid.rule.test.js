const rules = require("../../../src/rules/auth.rules");
const errors = require("../../../src/errors");

describe("rules/auth.sessionValid.rule", () => {
  const validSession = (overrides = {}) => ({
    id: "session-1",
    expiresAt: new Date("2026-12-22T13:00:00.000Z"),
    revokedAt: null,
    ...overrides,
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("ne lève rien pour une session active et non expirée", () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(new Date("2026-12-22T12:00:00.000Z"));

    // Act & Assert
    expect(() => rules.ensureSessionIsValid(validSession())).not.toThrow();
  });

  it.each([
    ["expirée", new Date("2026-12-22T11:59:59.000Z"), null, "SESSION_EXPIRED"],
    ["sans expiration", null, null, "SESSION_EXPIRED"],
    [
      "révoquée",
      new Date("2026-12-22T13:00:00.000Z"),
      new Date("2026-12-22T12:00:00.000Z"),
      "SESSION_REVOKED",
    ],
  ])(
    "lève %s avec le bon code",
    (_label, expiresAt, revokedAt, expectedCode) => {
      // Arrange
      jest.useFakeTimers().setSystemTime(new Date("2026-12-22T12:00:00.000Z"));

      // Act
      let thrown;

      try {
        rules.ensureSessionIsValid(validSession({ expiresAt, revokedAt }));
      } catch (error) {
        thrown = error;
      }

      // Assert
      expect(thrown).toBeInstanceOf(errors.AppError);
      expect(thrown.statusCode).toBe(401);
      expect(thrown.errorCode).toBe(errors.ERROR_CODES[expectedCode]);
    },
  );
});
