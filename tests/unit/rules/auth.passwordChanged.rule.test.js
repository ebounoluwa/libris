const rules = require("../../../src/rules");
const errors = require("../../../src/errors");

describe("rules/auth.passwordChanged.rule", () => {
  it("ne lève rien quand le nouveau mot de passe est différent", () => {
    // Act & Assert
    expect(() =>
      rules.ensurePasswordChanged("Secret123!", "Nouveau123!"),
    ).not.toThrow();
  });

  it("lève PASSWORD_UNCHANGED quand les mots de passe sont identiques", () => {
    // Act
    let thrown;

    try {
      rules.ensurePasswordChanged("Secret123!", "Secret123!");
    } catch (error) {
      thrown = error;
    }

    // Assert
    expect(thrown).toBeInstanceOf(errors.AppError);
    expect(thrown.statusCode).toBe(400);
    expect(thrown.errorCode).toBe(errors.ERROR_CODES.PASSWORD_UNCHANGED);
    expect(thrown.message).toBe(
      "Le nouveau mot de passe doit être différent du mot de passe actuel.",
    );
  });
});
