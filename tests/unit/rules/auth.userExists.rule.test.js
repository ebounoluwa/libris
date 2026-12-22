const rules = require("../../../src/rules/auth.rules");
const errors = require("../../../src/errors");

describe("rules/auth.userExists.rule", () => {
  it("ne lève rien quand l’utilisateur existe", () => {
    // Act & Assert
    expect(() => rules.assertUserExists({ id: "user-1" })).not.toThrow();
  });

  it("utilise le message explicite fourni quand l’utilisateur est introuvable", () => {
    // Act
    let thrown;

    try {
      rules.assertUserExists(null, "Utilisateur introuvable.");
    } catch (error) {
      thrown = error;
    }

    // Assert
    expect(thrown).toBeInstanceOf(errors.AppError);
    expect(thrown.statusCode).toBe(401);
    expect(thrown.errorCode).toBe(errors.ERROR_CODES.UNAUTHORIZED);
    expect(thrown.message).toBe("Utilisateur introuvable.");
  });

  it("lève UNAUTHORIZED quand l’utilisateur est introuvable", () => {
    // Act
    let thrown;

    try {
      rules.assertUserExists(null);
    } catch (error) {
      thrown = error;
    }

    // Assert
    expect(thrown).toBeInstanceOf(errors.AppError);
    expect(thrown.statusCode).toBe(401);
    expect(thrown.errorCode).toBe(errors.ERROR_CODES.UNAUTHORIZED);
  });
});
