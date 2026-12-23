const errors = require("../../../src/errors");

describe("errors/domains/book.errors", () => {
  it.each([
    ["bookNotFoundError", 404, "BOOK_NOT_FOUND", "Livre introuvable."],
    [
      "bookIsbnAlreadyExistsError",
      409,
      "BOOK_ISBN_ALREADY_EXISTS",
      "Un livre avec cet ISBN existe déjà.",
    ],
    [
      "bookCopiesBelowLoanedError",
      409,
      "BOOK_COPIES_BELOW_LOANED",
      "Le nombre total d'exemplaires ne peut pas être inférieur au nombre d'exemplaires prêtés.",
    ],
    [
      "bookHasLoansError",
      409,
      "BOOK_HAS_LOANS",
      "Suppression impossible : des prêts référencent ce livre.",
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
    const error = errors.bookNotFoundError("Livre supprimé.", "CUSTOM_CODE");

    // Assert
    expect(error.message).toBe("Livre supprimé.");
    expect(error.errorCode).toBe("CUSTOM_CODE");
  });
});
