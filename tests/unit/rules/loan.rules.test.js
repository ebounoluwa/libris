const { LOAN_STATUS, MEMBER_STATUS } = require("../../../src/constants");
const rules = require("../../../src/rules");
const errors = require("../../../src/errors");

const captureError = (fn) => {
  try {
    fn();
    return null;
  } catch (error) {
    return error;
  }
};

describe("rules/loan.rules", () => {
  describe("ensureMemberActive", () => {
    it("ne lève rien pour un membre actif", () => {
      // Act
      const error = captureError(() =>
        rules.ensureMemberActive({ status: MEMBER_STATUS.ACTIVE }),
      );

      // Assert
      expect(error).toBeNull();
    });

    it("lève MEMBER_SUSPENDED pour un membre suspendu", () => {
      // Act
      const error = captureError(() =>
        rules.ensureMemberActive({ status: MEMBER_STATUS.SUSPENDED }),
      );

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(409);
      expect(error.errorCode).toBe(errors.ERROR_CODES.MEMBER_SUSPENDED);
    });
  });

  describe("ensureNoActiveLoan", () => {
    it("ne lève rien sans prêt actif pour ce livre", () => {
      // Act
      const error = captureError(() => rules.ensureNoActiveLoan(false));

      // Assert
      expect(error).toBeNull();
    });

    it("lève LOAN_ALREADY_ACTIVE si un prêt actif existe", () => {
      // Act
      const error = captureError(() => rules.ensureNoActiveLoan(true));

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(409);
      expect(error.errorCode).toBe(errors.ERROR_CODES.LOAN_ALREADY_ACTIVE);
    });
  });

  describe("ensureLoanQuotaAvailable", () => {
    it("ne lève rien sous le quota maximal", () => {
      // Act
      const error = captureError(() => rules.ensureLoanQuotaAvailable(2, 3));

      // Assert
      expect(error).toBeNull();
    });

    it.each([
      ["au quota exact", 3],
      ["au-dessus du quota", 4],
    ])("lève LOAN_QUOTA_EXCEEDED %s", (_label, count) => {
      // Act
      const error = captureError(() =>
        rules.ensureLoanQuotaAvailable(count, 3),
      );

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(409);
      expect(error.errorCode).toBe(errors.ERROR_CODES.LOAN_QUOTA_EXCEEDED);
    });
  });

  describe("ensureBookAvailable", () => {
    it("ne lève rien si un exemplaire est disponible", () => {
      // Act
      const error = captureError(() =>
        rules.ensureBookAvailable({ copiesAvailable: 1 }),
      );

      // Assert
      expect(error).toBeNull();
    });

    it("lève BOOK_UNAVAILABLE sans exemplaire disponible", () => {
      // Act
      const error = captureError(() =>
        rules.ensureBookAvailable({ copiesAvailable: 0 }),
      );

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(409);
      expect(error.errorCode).toBe(errors.ERROR_CODES.BOOK_UNAVAILABLE);
    });
  });

  describe("ensureLoanExists", () => {
    it("ne lève rien pour un prêt existant", () => {
      // Act
      const error = captureError(() =>
        rules.ensureLoanExists({ id: "loan-1" }),
      );

      // Assert
      expect(error).toBeNull();
    });

    it("lève LOAN_NOT_FOUND pour un prêt absent", () => {
      // Act
      const error = captureError(() => rules.ensureLoanExists(null));

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(404);
      expect(error.errorCode).toBe(errors.ERROR_CODES.LOAN_NOT_FOUND);
    });
  });

  describe("ensureLoanNotReturned", () => {
    it.each([LOAN_STATUS.ACTIVE, LOAN_STATUS.OVERDUE])(
      "ne lève rien pour un prêt %s",
      (status) => {
        // Act
        const error = captureError(() =>
          rules.ensureLoanNotReturned({ status }),
        );

        // Assert
        expect(error).toBeNull();
      },
    );

    it("lève LOAN_ALREADY_RETURNED pour un prêt déjà retourné", () => {
      // Act
      const error = captureError(() =>
        rules.ensureLoanNotReturned({ status: LOAN_STATUS.RETURNED }),
      );

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(409);
      expect(error.errorCode).toBe(errors.ERROR_CODES.LOAN_ALREADY_RETURNED);
    });
  });

  describe("ensureLoanReturnable", () => {
    it("ne lève rien pour un prêt actif ou en retard", () => {
      // Act
      const activeError = captureError(() =>
        rules.ensureLoanReturnable({ status: LOAN_STATUS.ACTIVE }),
      );
      const overdueError = captureError(() =>
        rules.ensureLoanReturnable({ status: LOAN_STATUS.OVERDUE }),
      );

      // Assert
      expect(activeError).toBeNull();
      expect(overdueError).toBeNull();
    });

    it("lève LOAN_NOT_FOUND pour un prêt absent", () => {
      // Act
      const error = captureError(() => rules.ensureLoanReturnable(null));

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(404);
      expect(error.errorCode).toBe(errors.ERROR_CODES.LOAN_NOT_FOUND);
    });

    it("lève LOAN_ALREADY_RETURNED pour un prêt retourné", () => {
      // Act
      const error = captureError(() =>
        rules.ensureLoanReturnable({ status: LOAN_STATUS.RETURNED }),
      );

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(409);
      expect(error.errorCode).toBe(errors.ERROR_CODES.LOAN_ALREADY_RETURNED);
    });
  });

  describe("ensureBookReserved", () => {
    it("ne lève rien lorsque le prêt est créé", () => {
      // Act
      const error = captureError(() =>
        rules.ensureBookReserved({ id: "loan-1" }),
      );

      // Assert
      expect(error).toBeNull();
    });

    it("lève BOOK_UNAVAILABLE lorsque le stock n'a pas pu être décrémenté", () => {
      // Act
      const error = captureError(() => rules.ensureBookReserved(null));

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(409);
      expect(error.errorCode).toBe(errors.ERROR_CODES.BOOK_UNAVAILABLE);
    });
  });

  describe("ensureLoanReturnCompleted", () => {
    it("ne lève rien lorsque le retour est enregistré", () => {
      // Act
      const error = captureError(() =>
        rules.ensureLoanReturnCompleted({ id: "loan-1" }),
      );

      // Assert
      expect(error).toBeNull();
    });

    it("lève LOAN_ALREADY_RETURNED lorsque le retour n'a pas pu être enregistré", () => {
      // Act
      const error = captureError(() => rules.ensureLoanReturnCompleted(null));

      // Assert
      expect(error).toBeInstanceOf(errors.AppError);
      expect(error.statusCode).toBe(409);
      expect(error.errorCode).toBe(errors.ERROR_CODES.LOAN_ALREADY_RETURNED);
    });
  });
});
