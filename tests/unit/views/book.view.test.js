const views = require("../../../src/views");

describe("views/book.view", () => {
  it("expose tous les champs du contrat dans BOOK_VIEW", () => {
    // Assert
    expect(views.BOOK_VIEW).toEqual({
      id: true,
      title: true,
      author: true,
      isbn: true,
      copiesTotal: true,
      copiesAvailable: true,
      createdAt: true,
      updatedAt: true,
    });
  });

  it("expose une projection résumée réutilisable par les prêts", () => {
    // Assert
    expect(views.BOOK_SUMMARY_VIEW).toEqual({
      id: true,
      title: true,
      author: true,
      isbn: true,
    });
    expect(views.BOOK_SUMMARY_VIEW).not.toHaveProperty("copiesTotal");
    expect(views.BOOK_SUMMARY_VIEW).not.toHaveProperty("copiesAvailable");
  });
});
