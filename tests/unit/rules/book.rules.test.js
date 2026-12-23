const rules = require("../../../src/rules/book.rules");
const errors = require("../../../src/errors");

const captureError = (fn) => {
  try {
    fn();
    return null;
  } catch (error) {
    return error;
  }
};

describe("rules/book.rules", () => {
  describe("ensureBookExists", () => {
    it("ne lève rien pour un livre existant", () => {
      // Act
      const error = captureError(() =>
        rules.ensureBookExists({ id: "book-1" }),
      );

      // Assert
      expect(error).toBeNull();
    });

    it("lève BOOK_NOT_FOUND pour un livre absent", () => {
      // Act
      const error = captureError(() => rules.ensureBookExists(null));

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(404);
      expect(error.errorCode).toBe(errors.ERROR_CODES.BOOK_NOT_FOUND);
    });
  });

  describe("ensureIsbnAvailable", () => {
    it("ne lève rien si aucun livre ne possède l’ISBN", () => {
      // Act
      const error = captureError(() => rules.ensureIsbnAvailable(null));

      // Assert
      expect(error).toBeNull();
    });

    it("ne lève rien si l’ISBN appartient au livre courant", () => {
      // Act
      const error = captureError(() =>
        rules.ensureIsbnAvailable({ id: "book-1" }, "book-1"),
      );

      // Assert
      expect(error).toBeNull();
    });

    it("lève BOOK_ISBN_ALREADY_EXISTS si un autre livre possède l’ISBN", () => {
      // Act
      const error = captureError(() =>
        rules.ensureIsbnAvailable({ id: "book-2" }, "book-1"),
      );

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(409);
      expect(error.errorCode).toBe(errors.ERROR_CODES.BOOK_ISBN_ALREADY_EXISTS);
    });
  });

  describe("ensureCopiesConsistent", () => {
    it("ne lève rien pour des exemplaires cohérents", () => {
      // Act
      const error = captureError(() =>
        rules.ensureCopiesConsistent({
          copiesTotal: 5,
          copiesAvailable: 3,
          loanedCopies: 2,
        }),
      );

      // Assert
      expect(error).toBeNull();
    });

    it("lève BOOK_COPIES_BELOW_LOANED si le total est inférieur aux prêts", () => {
      // Act
      const error = captureError(() =>
        rules.ensureCopiesConsistent({
          copiesTotal: 1,
          copiesAvailable: -1,
          loanedCopies: 2,
        }),
      );

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(409);
      expect(error.errorCode).toBe(errors.ERROR_CODES.BOOK_COPIES_BELOW_LOANED);
    });

    it.each([
      ["disponibles négatifs", { copiesTotal: 5, copiesAvailable: -1 }],
      [
        "disponibles supérieurs au total",
        { copiesTotal: 5, copiesAvailable: 6 },
      ],
    ])("lève BOOK_COPIES_BELOW_LOANED pour %s", (_label, values) => {
      // Act
      const error = captureError(() =>
        rules.ensureCopiesConsistent({ ...values, loanedCopies: 0 }),
      );

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.errorCode).toBe(errors.ERROR_CODES.BOOK_COPIES_BELOW_LOANED);
    });
  });

  describe("ensureBookNotLoaned", () => {
    it("ne lève rien sans prêt", () => {
      // Act
      const error = captureError(() => rules.ensureBookNotLoaned(0));

      // Assert
      expect(error).toBeNull();
    });

    it("lève BOOK_HAS_LOANS si des prêts existent", () => {
      // Act
      const error = captureError(() => rules.ensureBookNotLoaned(2));

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(409);
      expect(error.errorCode).toBe(errors.ERROR_CODES.BOOK_HAS_LOANS);
    });
  });
});
