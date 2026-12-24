const rules = require("../../../src/rules");
const errors = require("../../../src/errors");

describe("rules/auth.passwordResetCompleted.rule", () => {
  it("ne lève rien quand la réinitialisation a abouti", () => {
    // Act & Assert
    expect(() =>
      rules.ensurePasswordResetCompleted({ id: "user-1" }),
    ).not.toThrow();
  });

  it("lève INVALID_PASSWORD_RESET_TOKEN si la transaction n’a pas consommé le jeton", () => {
    // Act
    let thrown;

    try {
      rules.ensurePasswordResetCompleted(null);
    } catch (error) {
      thrown = error;
    }

    // Assert
    expect(thrown).toBeInstanceOf(errors.AppError);
    expect(thrown.statusCode).toBe(400);
    expect(thrown.errorCode).toBe(
      errors.ERROR_CODES.INVALID_PASSWORD_RESET_TOKEN,
    );
    expect(thrown.message).toBe("Lien de réinitialisation invalide ou expiré.");
    expect(thrown.data).toEqual({ requiresNewCode: true });
  });
});
