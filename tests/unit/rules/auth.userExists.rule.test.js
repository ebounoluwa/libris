const rules = require("../../../src/rules/auth.rules");
const errors = require("../../../src/errors");

describe("rules/auth.userExists.rule", () => {
  it("ne lève rien quand l’utilisateur existe", () => {
    // Act & Assert
    expect(() => rules.ensureUserExists({ id: "user-1" })).not.toThrow();
  });

  it("lève UNAUTHORIZED quand l’utilisateur est introuvable", () => {
    // Act
    let thrown;

    try {
      rules.ensureUserExists(null);
    } catch (error) {
      thrown = error;
    }

    // Assert
    expect(thrown).toBeInstanceOf(errors.AppError);
    expect(thrown.statusCode).toBe(401);
    expect(thrown.errorCode).toBe(errors.ERROR_CODES.UNAUTHORIZED);
  });
});
