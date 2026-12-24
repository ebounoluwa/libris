const errors = require("../../../src/errors");

describe("errors/auth.errors", () => {
  it.each([
    [
      "emailAlreadyExistsError",
      409,
      "EMAIL_ALREADY_EXISTS",
      "Cette adresse email est déjà utilisée.",
    ],
    [
      "invalidCredentialsError",
      401,
      "INVALID_CREDENTIALS",
      "Email ou mot de passe incorrect.",
    ],
    [
      "invalidCurrentPasswordError",
      400,
      "INVALID_CURRENT_PASSWORD",
      "Mot de passe actuel incorrect.",
    ],
    [
      "passwordUnchangedError",
      400,
      "PASSWORD_UNCHANGED",
      "Le nouveau mot de passe doit être différent du mot de passe actuel.",
    ],
    [
      "invalidPasswordResetTokenError",
      400,
      "INVALID_PASSWORD_RESET_TOKEN",
      "Lien de réinitialisation invalide ou expiré.",
    ],
    [
      "emailNotVerifiedError",
      403,
      "EMAIL_NOT_VERIFIED",
      "Adresse email non vérifiée. Consultez l'email envoyé à l'inscription.",
    ],
    ["invalidOtpError", 400, "INVALID_OTP", "Code de vérification invalide."],
    ["otpExpiredError", 400, "OTP_EXPIRED", "Code de vérification expiré."],
    [
      "otpMaxAttemptsReachedError",
      429,
      "OTP_MAX_ATTEMPTS_REACHED",
      "Nombre maximal de tentatives de vérification atteint.",
    ],
    [
      "tokenInvalidOrExpiredError",
      401,
      "TOKEN_INVALID_OR_EXPIRED",
      "Token invalide ou expiré.",
    ],
    [
      "invalidTokenTypeError",
      401,
      "INVALID_TOKEN_TYPE",
      "Type de token invalide.",
    ],
    [
      "tokenVersionMismatchError",
      401,
      "TOKEN_VERSION_MISMATCH",
      "Session révoquée. Veuillez vous reconnecter.",
    ],
    [
      "sessionNotFoundError",
      401,
      "SESSION_NOT_FOUND",
      "Session introuvable. Veuillez vous reconnecter.",
    ],
    [
      "sessionExpiredError",
      401,
      "SESSION_EXPIRED",
      "Session expirée. Veuillez vous reconnecter.",
    ],
    [
      "sessionRevokedError",
      401,
      "SESSION_REVOKED",
      "Session révoquée. Veuillez vous reconnecter.",
    ],
  ])(
    "%s construit une AppError %i avec le code %s",
    (factoryName, statusCode, errorCode, defaultMessage) => {
      // Act
      const error = errors[factoryName]();

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(statusCode);
      expect(error.errorCode).toBe(errorCode);
      expect(error.message).toBe(defaultMessage);
      expect(error.isOperational).toBe(true);
    },
  );

  it("accepte un message et un code personnalisés", () => {
    // Act
    const error = errors.invalidOtpError("Code inconnu.", "CUSTOM_CODE");

    // Assert
    expect(error.message).toBe("Code inconnu.");
    expect(error.errorCode).toBe("CUSTOM_CODE");
  });

  it.each([
    ["invalidOtpError", errors.invalidOtpError(), true],
    ["otpExpiredError", errors.otpExpiredError(), true],
    ["otpMaxAttemptsReachedError", errors.otpMaxAttemptsReachedError(), true],
    [
      "invalidPasswordResetTokenError",
      errors.invalidPasswordResetTokenError(),
      true,
    ],
    [
      "invalidOtpError avec données personnalisées",
      errors.invalidOtpError(undefined, undefined, {
        requiresNewCode: false,
      }),
      false,
    ],
  ])(
    "%s expose le drapeau requiresNewCode dans data",
    (_label, error, requiresNewCode) => {
      // Assert
      expect(error.data).toEqual({ requiresNewCode });
    },
  );
});
