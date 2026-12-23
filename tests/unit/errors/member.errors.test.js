const errors = require("../../../src/errors");

describe("errors/domains/member.errors", () => {
  it.each([
    ["memberNotFoundError", 404, "MEMBER_NOT_FOUND", "Membre introuvable."],
    [
      "memberEmailAlreadyExistsError",
      409,
      "MEMBER_EMAIL_ALREADY_EXISTS",
      "Un membre avec cet email existe déjà.",
    ],
    [
      "memberSuspendedError",
      409,
      "MEMBER_SUSPENDED",
      "Ce membre est suspendu.",
    ],
    [
      "memberHasLoansError",
      409,
      "MEMBER_HAS_LOANS",
      "Suppression impossible : des prêts référencent ce membre.",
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
    const error = errors.memberNotFoundError("Membre supprimé.", "CUSTOM_CODE");

    // Assert
    expect(error.message).toBe("Membre supprimé.");
    expect(error.errorCode).toBe("CUSTOM_CODE");
  });
});
