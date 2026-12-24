const rules = require("../../../src/rules");
const errors = require("../../../src/errors");

describe("rules/auth.passwordResetUserExists.rule", () => {
  it("ne lève rien quand l’utilisateur existe", () => {
    // Act & Assert
    expect(() =>
      rules.ensurePasswordResetUserExists({ id: "user-1" }),
    ).not.toThrow();
  });

  it("lève INVALID_OTP générique avec requiresNewCode quand l’utilisateur est inconnu", () => {
    // Act
    let thrown;

    try {
      rules.ensurePasswordResetUserExists(null);
    } catch (error) {
      thrown = error;
    }

    // Assert
    expect(thrown).toBeInstanceOf(errors.AppError);
    expect(thrown.statusCode).toBe(400);
    expect(thrown.errorCode).toBe(errors.ERROR_CODES.INVALID_OTP);
    expect(thrown.message).toBe("Code de vérification invalide.");
    expect(thrown.data).toEqual({ requiresNewCode: true });
  });
});
