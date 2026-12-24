const views = require("../../../src/views");

describe("views/loan.view", () => {
  it("expose tous les champs du contrat dans LOAN_VIEW avec les résumés book et member", () => {
    // Assert
    expect(views.LOAN_VIEW).toEqual({
      id: true,
      bookId: true,
      memberId: true,
      status: true,
      borrowedAt: true,
      dueAt: true,
      returnedAt: true,
      fineAmount: true,
      book: {
        select: {
          id: true,
          title: true,
          author: true,
          isbn: true,
        },
      },
      member: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      createdAt: true,
      updatedAt: true,
    });
  });

  it("formate fineAmount en chaîne décimale à deux décimales", () => {
    // Arrange
    const loan = {
      id: "loan-id",
      fineAmount: "1.5",
      book: { id: "book-id" },
      member: { id: "member-id" },
    };

    // Act
    const formatted = views.formatLoan(loan);

    // Assert
    expect(formatted).toEqual({
      id: "loan-id",
      fineAmount: "1.50",
      book: { id: "book-id" },
      member: { id: "member-id" },
    });
    expect(formatted).not.toBe(loan);
    expect(loan.fineAmount).toBe("1.5");
  });

  it("formate un montant nul et retourne null pour un prêt absent", () => {
    // Act & Assert
    expect(views.formatLoan({ fineAmount: 0 }).fineAmount).toBe("0.00");
    expect(views.formatLoan(null)).toBeNull();
  });
});
