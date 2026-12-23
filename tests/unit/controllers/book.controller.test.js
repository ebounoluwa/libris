const controllers = require("../../../src/controllers");
const services = require("../../../src/services");
const { buildRes } = require("../../helpers/http.helper");

describe("controllers/book.controller", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("répond 200 avec la liste paginée des livres", async () => {
    // Arrange
    const page = {
      items: [{ id: "book-1", title: "Clean Code" }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    };
    const list = jest.spyOn(services, "listBooks").mockResolvedValue(page);
    const req = { query: { page: "1", limit: "20" } };
    const res = buildRes();

    // Act
    await controllers.listBooks(req, res);

    // Assert
    expect(list).toHaveBeenCalledWith(req.query);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 200,
      message: "Liste des livres récupérée avec succès.",
      data: page,
    });
  });

  it("propage le rejet du service de liste", async () => {
    // Arrange
    const error = new Error("boom");
    jest.spyOn(services, "listBooks").mockRejectedValue(error);

    // Act
    const promise = controllers.listBooks({ query: {} }, buildRes());

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 200 avec le détail d’un livre", async () => {
    // Arrange
    const book = { id: "book-1", title: "Clean Code" };
    const get = jest.spyOn(services, "getBookById").mockResolvedValue(book);
    const req = { params: { id: "book-1" } };
    const res = buildRes();

    // Act
    await controllers.getBookById(req, res);

    // Assert
    expect(get).toHaveBeenCalledWith("book-1");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 200,
      message: "Livre récupéré avec succès.",
      data: book,
    });
  });

  it("propage le rejet du service de détail", async () => {
    // Arrange
    const error = new Error("not found");
    jest.spyOn(services, "getBookById").mockRejectedValue(error);

    // Act
    const promise = controllers.getBookById(
      { params: { id: "book-1" } },
      buildRes(),
    );

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 201 avec le livre créé", async () => {
    // Arrange
    const book = { id: "book-1", title: "Clean Code" };
    const create = jest.spyOn(services, "createBook").mockResolvedValue(book);
    const req = { body: { title: "Clean Code" } };
    const res = buildRes();

    // Act
    await controllers.createBook(req, res);

    // Assert
    expect(create).toHaveBeenCalledWith(req.body);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 201,
      message: "Livre créé avec succès.",
      data: book,
    });
  });

  it("propage le rejet du service de création", async () => {
    // Arrange
    const error = new Error("isbn déjà utilisé");
    jest.spyOn(services, "createBook").mockRejectedValue(error);

    // Act
    const promise = controllers.createBook({ body: {} }, buildRes());

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 200 avec le livre mis à jour", async () => {
    // Arrange
    const book = { id: "book-1", title: "Clean Architecture" };
    const update = jest.spyOn(services, "updateBook").mockResolvedValue(book);
    const req = {
      params: { id: "book-1" },
      body: { title: "Clean Architecture" },
    };
    const res = buildRes();

    // Act
    await controllers.updateBook(req, res);

    // Assert
    expect(update).toHaveBeenCalledWith("book-1", req.body);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 200,
      message: "Livre mis à jour avec succès.",
      data: book,
    });
  });

  it("propage le rejet du service de mise à jour", async () => {
    // Arrange
    const error = new Error("not found");
    jest.spyOn(services, "updateBook").mockRejectedValue(error);

    // Act
    const promise = controllers.updateBook(
      { params: { id: "book-1" }, body: {} },
      buildRes(),
    );

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 204 sans corps après suppression", async () => {
    // Arrange
    const remove = jest
      .spyOn(services, "deleteBook")
      .mockResolvedValue(undefined);
    const req = { params: { id: "book-1" } };
    const res = buildRes();

    // Act
    await controllers.deleteBook(req, res);

    // Assert
    expect(remove).toHaveBeenCalledWith("book-1");
    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.end).toHaveBeenCalledWith();
    expect(res.json).not.toHaveBeenCalled();
  });

  it("propage le rejet du service de suppression", async () => {
    // Arrange
    const error = new Error("livre prêté");
    jest.spyOn(services, "deleteBook").mockRejectedValue(error);

    // Act
    const promise = controllers.deleteBook(
      { params: { id: "book-1" } },
      buildRes(),
    );

    // Assert
    await expect(promise).rejects.toBe(error);
  });
});
