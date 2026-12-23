const {
  bookCreateSchema,
  bookUpdateSchema,
  bookListQuerySchema,
  bookIdSchema,
} = require("../../../src/validators");

describe("validators/book.validator — création", () => {
  const validBody = {
    title: "  Clean Code  ",
    author: "  Robert C. Martin ",
    isbn: "978-0132350884",
    copiesTotal: 3,
  };

  it("accepte un corps valide et normalise title/author/isbn", () => {
    // Act
    const { error, value } = bookCreateSchema.validate(validBody);

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({
      title: "Clean Code",
      author: "Robert C. Martin",
      isbn: "9780132350884",
      copiesTotal: 3,
    });
  });

  it("applique copiesTotal par défaut à 1", () => {
    // Arrange
    const body = { ...validBody };
    delete body.copiesTotal;

    // Act
    const { error, value } = bookCreateSchema.validate(body);

    // Assert
    expect(error).toBeUndefined();
    expect(value.copiesTotal).toBe(1);
  });

  it("normalise un ISBN-10 avec espaces, tirets et x minuscule", () => {
    // Act
    const { error, value } = bookCreateSchema.validate({
      ...validBody,
      isbn: " 0-8044-2957-x ",
    });

    // Assert
    expect(error).toBeUndefined();
    expect(value.isbn).toBe("080442957X");
  });

  it.each(["title", "author", "isbn"])("refuse un corps sans %s", (field) => {
    // Arrange
    const body = { ...validBody };
    delete body[field];

    // Act
    const { error } = bookCreateSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });

  it.each([
    ["un titre vide", { title: "   " }],
    ["un titre trop long", { title: "a".repeat(201) }],
    ["un auteur vide", { author: "   " }],
    ["un auteur trop long", { author: "a".repeat(151) }],
    ["un ISBN vide", { isbn: "   " }],
    ["un ISBN trop court", { isbn: "123456789" }],
    ["un ISBN-10 avec lettre invalide", { isbn: "08044295AX" }],
    ["un ISBN-13 avec lettre", { isbn: "978013235088X" }],
    ["un ISBN-13 trop long", { isbn: "97801323508841" }],
    ["copiesTotal à 0", { copiesTotal: 0 }],
    ["copiesTotal au-dessus de 1000", { copiesTotal: 1001 }],
    ["copiesTotal non entier", { copiesTotal: 1.5 }],
    ["copiesTotal non numérique", { copiesTotal: "abc" }],
  ])("refuse %s", (_label, overrides) => {
    // Act
    const { error } = bookCreateSchema.validate({
      ...validBody,
      ...overrides,
    });

    // Assert
    expect(error).toBeDefined();
  });

  it("refuse un corps non-objet", () => {
    // Act
    const { error } = bookCreateSchema.validate(null);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/book.validator — mise à jour", () => {
  it("accepte une mise à jour partielle et normalise les champs fournis", () => {
    // Act
    const { error, value } = bookUpdateSchema.validate({
      title: "  Clean Architecture ",
      isbn: " 978-0134494166 ",
    });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({
      title: "Clean Architecture",
      isbn: "9780134494166",
    });
  });

  it("refuse un corps de mise à jour vide", () => {
    // Act
    const { error, value } = bookUpdateSchema.validate({});

    // Assert
    expect(error).toBeDefined();
    expect(error.details[0].message).toBe(
      "Au moins un champ doit être fourni pour la mise à jour.",
    );
    expect(value).toEqual({});
  });

  it.each([
    ["un titre vide", { title: "   " }],
    ["un auteur trop long", { author: "a".repeat(151) }],
    ["un ISBN invalide", { isbn: "12345" }],
    ["copiesTotal à 0", { copiesTotal: 0 }],
    ["copiesTotal non entier", { copiesTotal: 2.5 }],
  ])("refuse %s", (_label, body) => {
    // Act
    const { error } = bookUpdateSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/book.validator — liste", () => {
  it("applique les valeurs par défaut page et limit", () => {
    // Act
    const { error, value } = bookListQuerySchema.validate({});

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ page: 1, limit: 20 });
  });

  it("convertit les paramètres de query et nettoie search", () => {
    // Act
    const { error, value } = bookListQuerySchema.validate({
      page: "2",
      limit: "50",
      search: "  clean  ",
      available: "true",
    });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({
      page: 2,
      limit: 50,
      search: "clean",
      available: true,
    });
  });

  it("accepte un filtre available à false", () => {
    // Act
    const { error, value } = bookListQuerySchema.validate({
      available: "false",
    });

    // Assert
    expect(error).toBeUndefined();
    expect(value.available).toBe(false);
  });

  it.each([
    ["page à 0", { page: 0 }],
    ["page non entière", { page: 1.5 }],
    ["limit à 0", { limit: 0 }],
    ["limit au-dessus de 100", { limit: 101 }],
    ["available non booléen", { available: "maybe" }],
  ])("refuse %s", (_label, query) => {
    // Act
    const { error } = bookListQuerySchema.validate(query);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/book.validator — identifiant", () => {
  const validId = "550e8400-e29b-41d4-a716-446655440000";

  it("accepte un UUID valide", () => {
    // Act
    const { error, value } = bookIdSchema.validate({ id: validId });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ id: validId });
  });

  it.each([
    ["absent", {}],
    ["non UUID", { id: "not-a-uuid" }],
    ["vide", { id: "   " }],
  ])("refuse un identifiant %s", (_label, params) => {
    // Act
    const { error } = bookIdSchema.validate(params);

    // Assert
    expect(error).toBeDefined();
  });
});
