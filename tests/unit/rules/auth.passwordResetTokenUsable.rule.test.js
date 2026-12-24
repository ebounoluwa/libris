const rules = require("../../../src/rules");
const errors = require("../../../src/errors");

const buildToken = (overrides = {}) => ({
  id: "token-1",
  expiresAt: new Date("2026-12-24T12:10:00.000Z"),
  usedAt: null,
  ...overrides,
});

const expectInvalidToken = (fn) => {
  let thrown;

  try {
    fn();
  } catch (error) {
    thrown = error;
  }

  expect(thrown).toBeInstanceOf(errors.AppError);
  expect(thrown.statusCode).toBe(400);
  expect(thrown.errorCode).toBe(
    errors.ERROR_CODES.INVALID_PASSWORD_RESET_TOKEN,
  );
  expect(thrown.message).toBe("Lien de réinitialisation invalide ou expiré.");
  expect(thrown.data).toEqual({ requiresNewCode: true });
};

describe("rules/auth.passwordResetTokenUsable.rule", () => {
  const now = new Date("2026-12-24T12:00:00.000Z");

  it("ne lève rien pour un jeton futur non utilisé", () => {
    // Act & Assert
    expect(() =>
      rules.ensurePasswordResetTokenUsable(buildToken(), now),
    ).not.toThrow();
  });

  it("lève INVALID_PASSWORD_RESET_TOKEN si le jeton est absent", () => {
    // Act & Assert
    expectInvalidToken(() => rules.ensurePasswordResetTokenUsable(null, now));
  });

  it("lève INVALID_PASSWORD_RESET_TOKEN si le jeton est déjà utilisé", () => {
    // Arrange
    const token = buildToken({
      usedAt: new Date("2026-12-24T11:55:00.000Z"),
    });

    // Act & Assert
    expectInvalidToken(() => rules.ensurePasswordResetTokenUsable(token, now));
  });

  it("lève INVALID_PASSWORD_RESET_TOKEN à la date d’expiration exacte", () => {
    // Arrange
    const token = buildToken({ expiresAt: now });

    // Act & Assert
    expectInvalidToken(() => rules.ensurePasswordResetTokenUsable(token, now));
  });

  it("lève INVALID_PASSWORD_RESET_TOKEN si le jeton est expiré", () => {
    // Arrange
    const token = buildToken({
      expiresAt: new Date("2026-12-24T11:59:59.000Z"),
    });

    // Act & Assert
    expectInvalidToken(() => rules.ensurePasswordResetTokenUsable(token, now));
  });
});
