const rules = require("../../../src/rules");
const errors = require("../../../src/errors");

describe("rules/auth.otpAttemptsRemaining.rule", () => {
  it("ne lève rien tant que des tentatives restent", () => {
    // Act & Assert
    expect(() => rules.ensureOtpAttemptsRemaining(4, 5)).not.toThrow();
  });

  it("lève OTP_MAX_ATTEMPTS_REACHED quand le maximum est atteint", () => {
    // Act & Assert
    expect(() => rules.ensureOtpAttemptsRemaining(5, 5)).toThrow(
      errors.AppError,
    );

    try {
      rules.ensureOtpAttemptsRemaining(5, 5);
    } catch (error) {
      expect(error.statusCode).toBe(429);
      expect(error.errorCode).toBe(errors.ERROR_CODES.OTP_MAX_ATTEMPTS_REACHED);
      expect(error.data).toEqual({ requiresNewCode: true });
    }
  });
});
