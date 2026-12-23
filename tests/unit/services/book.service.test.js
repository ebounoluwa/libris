const services = require("../../../src/services");
const helpers = require("../../../src/helpers");
const repositories = require("../../../src/repositories");
const views = require("../../../src/views");

describe("services/book.service", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("délègue la liste des livres au helper", async () => {
    // Arrange
    const filters = { page: 2, limit: 10 };
    const page = { items: [], meta: { page: 2, limit: 10 } };
    const list = jest.spyOn(helpers, "listBooks").mockResolvedValue(page);

    // Act
    const result = await services.listBooks(filters);

    // Assert
    expect(list).toHaveBeenCalledWith(filters);
    expect(result).toBe(page);
  });

  it("délègue le détail d’un livre au helper", async () => {
    // Arrange
    const book = { id: "book-1", title: "Clean Code" };
    const get = jest.spyOn(helpers, "getBookById").mockResolvedValue(book);

    // Act
    const result = await services.getBookById("book-1");

    // Assert
    expect(get).toHaveBeenCalledWith("book-1");
    expect(result).toBe(book);
  });

  it("orchestre la préparation puis la création d’un livre", async () => {
    // Arrange
    const data = {
      title: "Clean Code",
      author: "Robert C. Martin",
      isbn: "9780132350884",
      copiesTotal: 3,
    };
    const payload = { ...data, copiesAvailable: 3 };
    const book = { id: "book-1", ...payload };
    const prepare = jest
      .spyOn(helpers, "prepareBookCreation")
      .mockResolvedValue(payload);
    const create = jest
      .spyOn(repositories, "createBook")
      .mockResolvedValue(book);

    // Act
    const result = await services.createBook(data);

    // Assert
    expect(prepare).toHaveBeenCalledWith(data);
    expect(create).toHaveBeenCalledWith(payload, views.BOOK_VIEW);
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      create.mock.invocationCallOrder[0],
    );
    expect(result).toBe(book);
  });

  it("propage l’erreur de préparation sans créer le livre", async () => {
    // Arrange
    const error = new Error("isbn déjà utilisé");
    jest.spyOn(helpers, "prepareBookCreation").mockRejectedValue(error);
    const create = jest.spyOn(repositories, "createBook");

    // Act
    const promise = services.createBook({});

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(create).not.toHaveBeenCalled();
  });

  it("orchestre la préparation puis la mise à jour d’un livre", async () => {
    // Arrange
    const data = { title: "Clean Architecture" };
    const payload = {
      title: "Clean Architecture",
      author: undefined,
      isbn: undefined,
      copiesTotal: undefined,
      copiesAvailable: undefined,
    };
    const book = { id: "book-1", title: "Clean Architecture" };
    const prepare = jest
      .spyOn(helpers, "prepareBookUpdate")
      .mockResolvedValue(payload);
    const update = jest
      .spyOn(repositories, "updateBook")
      .mockResolvedValue(book);

    // Act
    const result = await services.updateBook("book-1", data);

    // Assert
    expect(prepare).toHaveBeenCalledWith("book-1", data);
    expect(update).toHaveBeenCalledWith("book-1", payload, views.BOOK_VIEW);
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      update.mock.invocationCallOrder[0],
    );
    expect(result).toBe(book);
  });

  it("propage l’erreur de préparation sans mettre à jour le livre", async () => {
    // Arrange
    const error = new Error("livre introuvable");
    jest.spyOn(helpers, "prepareBookUpdate").mockRejectedValue(error);
    const update = jest.spyOn(repositories, "updateBook");

    // Act
    const promise = services.updateBook("book-1", { title: "X" });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(update).not.toHaveBeenCalled();
  });

  it("orchestre la vérification puis la suppression d’un livre", async () => {
    // Arrange
    const prepare = jest
      .spyOn(helpers, "prepareBookDeletion")
      .mockResolvedValue(undefined);
    const remove = jest
      .spyOn(repositories, "deleteBook")
      .mockResolvedValue({ id: "book-1" });

    // Act
    await services.deleteBook("book-1");

    // Assert
    expect(prepare).toHaveBeenCalledWith("book-1");
    expect(remove).toHaveBeenCalledWith("book-1");
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      remove.mock.invocationCallOrder[0],
    );
  });

  it("propage l’erreur de vérification sans supprimer le livre", async () => {
    // Arrange
    const error = new Error("livre prêté");
    jest.spyOn(helpers, "prepareBookDeletion").mockRejectedValue(error);
    const remove = jest.spyOn(repositories, "deleteBook");

    // Act
    const promise = services.deleteBook("book-1");

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(remove).not.toHaveBeenCalled();
  });
});
