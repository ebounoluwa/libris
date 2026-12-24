const rules = require("../../../src/rules");
const errors = require("../../../src/errors");

describe("rules/auth.otpCodeMatches.rule", () => {
  it("ne lève rien si le code correspond au hash", () => {
    // Act & Assert
    expect(() => rules.ensureOtpCodeMatches(true)).not.toThrow();
  });

  it("lève INVALID_OTP si le code ne correspond pas au hash", () => {
    // Act & Assert
    let thrown;

    try {
      rules.ensureOtpCodeMatches(false);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(errors.AppError);
    expect(thrown.statusCode).toBe(400);
    expect(thrown.errorCode).toBe(errors.ERROR_CODES.INVALID_OTP);
    expect(thrown.data).toEqual({ requiresNewCode: false });
  });
});
