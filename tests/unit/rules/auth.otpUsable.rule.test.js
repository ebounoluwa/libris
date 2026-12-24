const rules = require("../../../src/rules");
const errors = require("../../../src/errors");

const buildOtpCode = (overrides = {}) => ({
  id: "otp-1",
  attempts: 0,
  consumedAt: null,
  expiresAt: new Date("2026-12-21T12:10:00.000Z"),
  ...overrides,
});

const expectAppError = (fn, statusCode, errorCode) => {
  let thrown;

  try {
    fn();
  } catch (error) {
    thrown = error;
  }

  expect(thrown).toBeInstanceOf(errors.AppError);
  expect(thrown.statusCode).toBe(statusCode);
  expect(thrown.errorCode).toBe(errorCode);
  expect(thrown.data).toEqual({ requiresNewCode: true });
};

describe("rules/auth.otpUsable.rule", () => {
  it("ne lève rien pour un code actif avec des tentatives restantes", () => {
    // Act & Assert
    expect(() => rules.ensureOtpUsable(buildOtpCode(), 5)).not.toThrow();
  });

  it("lève INVALID_OTP si aucun code n’existe", () => {
    // Act & Assert
    expectAppError(
      () => rules.ensureOtpUsable(null, 5),
      400,
      errors.ERROR_CODES.INVALID_OTP,
    );
  });

  it("lève INVALID_OTP si le code est déjà consommé", () => {
    // Arrange
    const otpCode = buildOtpCode({
      consumedAt: new Date("2026-12-21T11:55:00.000Z"),
    });

    // Act & Assert
    expectAppError(
      () => rules.ensureOtpUsable(otpCode, 5),
      400,
      errors.ERROR_CODES.INVALID_OTP,
    );
  });

  it("lève OTP_MAX_ATTEMPTS_REACHED quand le maximum de tentatives est atteint", () => {
    // Arrange
    const otpCode = buildOtpCode({ attempts: 5 });

    // Act & Assert
    expectAppError(
      () => rules.ensureOtpUsable(otpCode, 5),
      429,
      errors.ERROR_CODES.OTP_MAX_ATTEMPTS_REACHED,
    );
  });
});
