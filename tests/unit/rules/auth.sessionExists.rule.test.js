const rules = require("../../../src/rules/auth.rules");
const errors = require("../../../src/errors");

describe("rules/auth.sessionExists.rule", () => {
  it("ne lève rien quand la session existe", () => {
    // Act & Assert
    expect(() => rules.ensureSessionExists({ id: "session-1" })).not.toThrow();
  });

  it("lève SESSION_NOT_FOUND quand la session est introuvable", () => {
    // Act
    let thrown;

    try {
      rules.ensureSessionExists(null);
    } catch (error) {
      thrown = error;
    }

    // Assert
    expect(thrown).toBeInstanceOf(errors.AppError);
    expect(thrown.statusCode).toBe(401);
    expect(thrown.errorCode).toBe(errors.ERROR_CODES.SESSION_NOT_FOUND);
    expect(thrown.message).toBe(
      "Session introuvable. Veuillez vous reconnecter.",
    );
  });
});
