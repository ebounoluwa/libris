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
});
