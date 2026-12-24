const errors = require("../../../src/errors");

describe("errors/domains/loan.errors", () => {
  it.each([
    ["loanNotFoundError", 404, "LOAN_NOT_FOUND", "Prêt introuvable."],
    [
      "loanAlreadyReturnedError",
      409,
      "LOAN_ALREADY_RETURNED",
      "Ce prêt a déjà été retourné.",
    ],
    [
      "loanAlreadyActiveError",
      409,
      "LOAN_ALREADY_ACTIVE",
      "Ce membre a déjà un prêt actif pour ce livre.",
    ],
    [
      "loanQuotaExceededError",
      409,
      "LOAN_QUOTA_EXCEEDED",
      "Quota maximal de prêts actifs atteint pour ce membre.",
    ],
    [
      "bookUnavailableError",
      409,
      "BOOK_UNAVAILABLE",
      "Aucun exemplaire disponible pour ce livre.",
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
    const error = errors.loanNotFoundError("Prêt supprimé.", "CUSTOM_CODE");

    // Assert
    expect(error.message).toBe("Prêt supprimé.");
    expect(error.errorCode).toBe("CUSTOM_CODE");
  });
});
