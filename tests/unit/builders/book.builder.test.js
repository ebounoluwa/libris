const builders = require("../../../src/builders");

describe("builders/book.builder", () => {
  it("assemble le payload de création attendu sans champ inconnu", () => {
    // Arrange
    const input = {
      title: "Clean Code",
      author: "Robert C. Martin",
      isbn: "9780132350884",
      copiesTotal: 3,
      copiesAvailable: 3,
      extra: "ignoré",
    };

    // Act
    const payload = builders.buildBookCreatePayload(input);

    // Assert
    expect(payload).toEqual({
      title: "Clean Code",
      author: "Robert C. Martin",
      isbn: "9780132350884",
      copiesTotal: 3,
      copiesAvailable: 3,
    });
    expect(payload).not.toHaveProperty("extra");
  });

  it("assemble le payload de mise à jour partielle avec les valeurs fournies", () => {
    // Arrange
    const input = {
      title: "Clean Architecture",
      copiesTotal: 5,
      copiesAvailable: 2,
    };

    // Act
    const payload = builders.buildBookUpdatePayload(input);

    // Assert
    expect(payload).toEqual({
      title: "Clean Architecture",
      copiesTotal: 5,
      copiesAvailable: 2,
    });
    expect(payload.author).toBeUndefined();
    expect(payload.isbn).toBeUndefined();
  });
});
