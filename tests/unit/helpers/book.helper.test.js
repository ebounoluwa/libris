const helpers = require("../../../src/helpers");
const repositories = require("../../../src/repositories");
const views = require("../../../src/views");
const errors = require("../../../src/errors");

describe("helpers/book.helper", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("listBooks", () => {
    it("retourne une page par défaut triée par titre avec les métadonnées", async () => {
      // Arrange
      const items = [{ id: "book-1", title: "Alpha" }];
      const find = jest
        .spyOn(repositories, "findBooks")
        .mockResolvedValue(items);
      const count = jest
        .spyOn(repositories, "countBooks")
        .mockResolvedValue(21);

      // Act
      const result = await helpers.listBooks();

      // Assert
      expect(find).toHaveBeenCalledWith(
        {
          where: {},
          orderBy: { title: "asc" },
          skip: 0,
          take: 20,
        },
        views.BOOK_VIEW,
      );
      expect(count).toHaveBeenCalledWith({});
      expect(result).toEqual({
        items,
        meta: { page: 1, limit: 20, total: 21, totalPages: 2 },
      });
    });

    it("construit la recherche insensible à la casse et le filtre disponible", async () => {
      // Arrange
      const find = jest.spyOn(repositories, "findBooks").mockResolvedValue([]);
      const count = jest.spyOn(repositories, "countBooks").mockResolvedValue(0);

      // Act
      await helpers.listBooks({
        page: 2,
        limit: 10,
        search: "clean",
        available: true,
      });

      // Assert
      const where = {
        OR: [
          { title: { contains: "clean", mode: "insensitive" } },
          { author: { contains: "clean", mode: "insensitive" } },
          { isbn: { contains: "clean", mode: "insensitive" } },
        ],
        copiesAvailable: { gt: 0 },
      };
      expect(find).toHaveBeenCalledWith(
        {
          where,
          orderBy: { title: "asc" },
          skip: 10,
          take: 10,
        },
        views.BOOK_VIEW,
      );
      expect(count).toHaveBeenCalledWith(where);
    });

    it("n’applique pas le filtre disponible quand available vaut false", async () => {
      // Arrange
      const find = jest.spyOn(repositories, "findBooks").mockResolvedValue([]);
      jest.spyOn(repositories, "countBooks").mockResolvedValue(0);

      // Act
      await helpers.listBooks({ available: false });

      // Assert
      expect(find).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
        views.BOOK_VIEW,
      );
    });
  });

  describe("getBookById", () => {
    it("retourne le livre trouvé avec BOOK_VIEW", async () => {
      // Arrange
      const book = { id: "book-1", title: "Clean Code" };
      const find = jest
        .spyOn(repositories, "findBookById")
        .mockResolvedValue(book);

      // Act
      const result = await helpers.getBookById("book-1");

      // Assert
      expect(find).toHaveBeenCalledWith("book-1", views.BOOK_VIEW);
      expect(result).toBe(book);
    });

    it("lève BOOK_NOT_FOUND si le livre est absent", async () => {
      // Arrange
      jest.spyOn(repositories, "findBookById").mockResolvedValue(null);

      // Act & Assert
      await expect(helpers.getBookById("inconnu")).rejects.toMatchObject({
        statusCode: 404,
        errorCode: errors.ERROR_CODES.BOOK_NOT_FOUND,
      });
    });
  });

  describe("prepareBookCreation", () => {
    const data = {
      title: "Clean Code",
      author: "Robert C. Martin",
      isbn: "9780132350884",
      copiesTotal: 3,
    };

    it("prépare le payload avec copiesAvailable égal à copiesTotal", async () => {
      // Arrange
      const find = jest.spyOn(repositories, "findBooks").mockResolvedValue([]);

      // Act
      const payload = await helpers.prepareBookCreation(data);

      // Assert
      expect(find).toHaveBeenCalledWith(
        { where: { isbn: data.isbn }, skip: 0, take: 1 },
        views.BOOK_SUMMARY_VIEW,
      );
      expect(payload).toEqual({
        title: data.title,
        author: data.author,
        isbn: data.isbn,
        copiesTotal: 3,
        copiesAvailable: 3,
      });
    });

    it("utilise copiesTotal à 1 par défaut", async () => {
      // Arrange
      jest.spyOn(repositories, "findBooks").mockResolvedValue([]);

      // Act
      const { copiesTotal, copiesAvailable } =
        await helpers.prepareBookCreation({
          title: data.title,
          author: data.author,
          isbn: data.isbn,
        });

      // Assert
      expect(copiesTotal).toBe(1);
      expect(copiesAvailable).toBe(1);
    });

    it("lève BOOK_ISBN_ALREADY_EXISTS si l’ISBN existe déjà", async () => {
      // Arrange
      jest.spyOn(repositories, "findBooks").mockResolvedValue([
        {
          id: "existing",
          isbn: data.isbn,
        },
      ]);

      // Act & Assert
      await expect(helpers.prepareBookCreation(data)).rejects.toMatchObject({
        statusCode: 409,
        errorCode: errors.ERROR_CODES.BOOK_ISBN_ALREADY_EXISTS,
      });
    });
  });

  describe("prepareBookUpdate", () => {
    const currentBook = {
      id: "book-1",
      title: "Clean Code",
      author: "Robert C. Martin",
      isbn: "9780132350884",
      copiesTotal: 3,
      copiesAvailable: 1,
    };

    it("prépare une mise à jour partielle du titre sans toucher aux exemplaires", async () => {
      // Arrange
      const find = jest
        .spyOn(repositories, "findBookById")
        .mockResolvedValue(currentBook);
      const findByIsbn = jest.spyOn(repositories, "findBooks");

      // Act
      const payload = await helpers.prepareBookUpdate("book-1", {
        title: "Clean Architecture",
      });

      // Assert
      expect(find).toHaveBeenCalledWith("book-1", views.BOOK_VIEW);
      expect(findByIsbn).not.toHaveBeenCalled();
      expect(payload).toEqual({
        title: "Clean Architecture",
        author: undefined,
        isbn: undefined,
        copiesTotal: undefined,
        copiesAvailable: undefined,
      });
    });

    it("conserve le nombre d’exemplaires prêtés lors d’une hausse de copiesTotal", async () => {
      // Arrange
      jest.spyOn(repositories, "findBookById").mockResolvedValue(currentBook);
      jest.spyOn(repositories, "findBooks").mockResolvedValue([]);

      // Act
      const payload = await helpers.prepareBookUpdate("book-1", {
        copiesTotal: 5,
      });

      // Assert
      expect(payload.copiesTotal).toBe(5);
      expect(payload.copiesAvailable).toBe(3);
    });

    it("refuse une copiesTotal inférieure aux exemplaires prêtés", async () => {
      // Arrange
      jest.spyOn(repositories, "findBookById").mockResolvedValue(currentBook);

      // Act & Assert
      await expect(
        helpers.prepareBookUpdate("book-1", { copiesTotal: 1 }),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: errors.ERROR_CODES.BOOK_COPIES_BELOW_LOANED,
      });
    });

    it("refuse un ISBN déjà utilisé par un autre livre", async () => {
      // Arrange
      jest.spyOn(repositories, "findBookById").mockResolvedValue(currentBook);
      jest.spyOn(repositories, "findBooks").mockResolvedValue([
        {
          id: "book-2",
          isbn: "9780134494166",
        },
      ]);

      // Act & Assert
      await expect(
        helpers.prepareBookUpdate("book-1", { isbn: "9780134494166" }),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: errors.ERROR_CODES.BOOK_ISBN_ALREADY_EXISTS,
      });
    });

    it("accepte de conserver l’ISBN du livre courant", async () => {
      // Arrange
      jest.spyOn(repositories, "findBookById").mockResolvedValue(currentBook);
      jest.spyOn(repositories, "findBooks").mockResolvedValue([
        {
          id: "book-1",
          isbn: currentBook.isbn,
        },
      ]);

      // Act
      const payload = await helpers.prepareBookUpdate("book-1", {
        isbn: currentBook.isbn,
      });

      // Assert
      expect(payload.isbn).toBe(currentBook.isbn);
    });

    it("lève BOOK_NOT_FOUND si le livre est absent", async () => {
      // Arrange
      jest.spyOn(repositories, "findBookById").mockResolvedValue(null);

      // Act & Assert
      await expect(
        helpers.prepareBookUpdate("inconnu", { title: "Nouveau" }),
      ).rejects.toMatchObject({
        statusCode: 404,
        errorCode: errors.ERROR_CODES.BOOK_NOT_FOUND,
      });
    });
  });

  describe("prepareBookDeletion", () => {
    it("ne lève rien si le livre existe et n’a aucun prêt", async () => {
      // Arrange
      jest
        .spyOn(repositories, "findBookById")
        .mockResolvedValue({ id: "book-1" });
      const count = jest
        .spyOn(repositories, "countLoansByBook")
        .mockResolvedValue(0);

      // Act
      await helpers.prepareBookDeletion("book-1");

      // Assert
      expect(count).toHaveBeenCalledWith("book-1");
    });

    it("lève BOOK_HAS_LOANS si des prêts référencent le livre", async () => {
      // Arrange
      jest
        .spyOn(repositories, "findBookById")
        .mockResolvedValue({ id: "book-1" });
      jest.spyOn(repositories, "countLoansByBook").mockResolvedValue(1);

      // Act & Assert
      await expect(helpers.prepareBookDeletion("book-1")).rejects.toMatchObject(
        {
          statusCode: 409,
          errorCode: errors.ERROR_CODES.BOOK_HAS_LOANS,
        },
      );
    });

    it("lève BOOK_NOT_FOUND si le livre est absent", async () => {
      // Arrange
      jest.spyOn(repositories, "findBookById").mockResolvedValue(null);
      const count = jest.spyOn(repositories, "countLoansByBook");

      // Act & Assert
      await expect(
        helpers.prepareBookDeletion("inconnu"),
      ).rejects.toMatchObject({
        statusCode: 404,
        errorCode: errors.ERROR_CODES.BOOK_NOT_FOUND,
      });
      expect(count).not.toHaveBeenCalled();
    });
  });
});
