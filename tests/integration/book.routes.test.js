const request = require("supertest");

const app = require("../../src/app");
const repositories = require("../../src/repositories");
const { ROLE, LOAN_STATUS } = require("../../src/constants");
const utils = require("../../src/utils");
const views = require("../../src/views");
const { prisma } = require("../../lib/prisma");
const { generateAccessToken } = require("../helpers/authToken.helper");
const { deleteUsers } = require("../helpers/db.helper");
const { buildBookPayload, uniqueIsbn } = require("../fixtures/books.fixture");
const { uniqueEmail } = require("../fixtures/users.fixture");

const UNKNOWN_UUID = "00000000-0000-4000-8000-000000000000";

describe("API intégration — Books", () => {
  const userIds = [];
  const bookIds = [];
  const loanIds = [];
  const memberIds = [];

  const withAuth = (req, accessToken) =>
    req.set("Authorization", `Bearer ${accessToken}`);

  const createAuthenticatedUser = async (role = ROLE.LIBRARIAN) => {
    const user = await repositories.createUser(
      {
        name: "Utilisateur Books",
        email: uniqueEmail("books"),
        passwordHash: "hash",
        emailVerified: true,
        role,
      },
      views.USER_SESSION_VIEW,
    );
    userIds.push(user.id);

    const sessionId = utils.generateUuid();
    await repositories.createUserSession({
      sessionIdHash: utils.hashInSha(sessionId),
      userId: user.id,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    return {
      user,
      accessToken: generateAccessToken(user, sessionId),
    };
  };

  const createBook = async (accessToken, overrides = {}) => {
    const res = await withAuth(
      request(app).post("/api/v1/books").send(buildBookPayload(overrides)),
      accessToken,
    );

    expect(res.status).toBe(201);
    bookIds.push(res.body.data.id);
    return res.body.data;
  };

  const createLoanForBook = async (bookId, status = LOAN_STATUS.ACTIVE) => {
    const member = await prisma.member.create({
      data: {
        name: "Membre Books",
        email: uniqueEmail("member"),
      },
    });
    memberIds.push(member.id);

    const loan = await prisma.loan.create({
      data: {
        bookId,
        memberId: member.id,
        status,
        dueAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        returnedAt: status === LOAN_STATUS.RETURNED ? new Date() : null,
      },
    });
    loanIds.push(loan.id);
    return loan;
  };

  const cleanup = async () => {
    for (const id of loanIds.splice(0)) {
      await prisma.loan.delete({ where: { id } }).catch(() => {});
    }
    for (const id of bookIds.splice(0)) {
      await prisma.book.delete({ where: { id } }).catch(() => {});
    }
    for (const id of memberIds.splice(0)) {
      await prisma.member.delete({ where: { id } }).catch(() => {});
    }
    await deleteUsers(userIds);
  };

  afterEach(cleanup);

  afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  describe("accès", () => {
    it.each([
      ["GET /api/v1/books", (req) => req.get("/api/v1/books")],
      [
        "GET /api/v1/books/:id",
        (req) => req.get(`/api/v1/books/${UNKNOWN_UUID}`),
      ],
      [
        "POST /api/v1/books",
        (req) => req.post("/api/v1/books").send(buildBookPayload()),
      ],
      [
        "PATCH /api/v1/books/:id",
        (req) =>
          req.patch(`/api/v1/books/${UNKNOWN_UUID}`).send({ title: "Titre" }),
      ],
      [
        "DELETE /api/v1/books/:id",
        (req) => req.delete(`/api/v1/books/${UNKNOWN_UUID}`),
      ],
    ])("%s refuse sans jeton (401)", async (_label, sendRequest) => {
      // Act
      const res = await sendRequest(request(app));

      // Assert
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 401,
        data: null,
      });
    });

    it.each([ROLE.ADMIN, ROLE.LIBRARIAN])(
      "%s peut lister et créer un livre",
      async (role) => {
        // Arrange
        const { accessToken } = await createAuthenticatedUser(role);

        // Act
        const list = await withAuth(
          request(app).get("/api/v1/books"),
          accessToken,
        );
        const created = await withAuth(
          request(app).post("/api/v1/books").send(buildBookPayload()),
          accessToken,
        );

        // Assert
        expect(list.status).toBe(200);
        expect(created.status).toBe(201);
        bookIds.push(created.body.data.id);
      },
    );
  });

  describe("GET /api/v1/books", () => {
    it("pagine et trie les livres par titre croissant", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const marker = `Pagination${Date.now()}`;
      await createBook(accessToken, { title: `Gamma ${marker}` });
      await createBook(accessToken, { title: `Alpha ${marker}` });
      await createBook(accessToken, { title: `Beta ${marker}` });

      // Act
      const firstPage = await withAuth(
        request(app)
          .get("/api/v1/books")
          .query({ search: marker, page: 1, limit: 2 }),
        accessToken,
      );
      const secondPage = await withAuth(
        request(app)
          .get("/api/v1/books")
          .query({ search: marker, page: 2, limit: 2 }),
        accessToken,
      );

      // Assert
      expect(firstPage.status).toBe(200);
      expect(firstPage.body.data.items.map((book) => book.title)).toEqual([
        `Alpha ${marker}`,
        `Beta ${marker}`,
      ]);
      expect(firstPage.body.data.meta).toEqual({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
      expect(secondPage.body.data.items.map((book) => book.title)).toEqual([
        `Gamma ${marker}`,
      ]);
      expect(secondPage.body.data.meta).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });

    it("applique les valeurs par défaut de pagination", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const marker = `Defaut${Date.now()}`;
      await createBook(accessToken, { title: `Livre ${marker}` });

      // Act
      const res = await withAuth(
        request(app).get("/api/v1/books").query({ search: marker }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body.data.meta).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
    });

    it("recherche sans tenir compte de la casse sur title, author et isbn", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const marker = `Search${Date.now()}x`;
      const titleBook = await createBook(accessToken, {
        title: `Titre ${marker}`,
        author: "Auteur Un",
        isbn: uniqueIsbn(),
      });
      const authorBook = await createBook(accessToken, {
        title: "Titre Deux",
        author: `Ecrivain ${marker}`,
        isbn: uniqueIsbn(),
      });
      const isbn = uniqueIsbn();
      const isbnBook = await createBook(accessToken, {
        title: "Titre Trois",
        author: "Auteur Trois",
        isbn,
      });

      // Act
      const byTitle = await withAuth(
        request(app)
          .get("/api/v1/books")
          .query({ search: marker.toLowerCase() }),
        accessToken,
      );
      const byAuthor = await withAuth(
        request(app)
          .get("/api/v1/books")
          .query({ search: marker.toUpperCase() }),
        accessToken,
      );
      const byIsbn = await withAuth(
        request(app).get("/api/v1/books").query({ search: isbn }),
        accessToken,
      );

      // Assert
      expect(byTitle.body.data.items.map((book) => book.id).sort()).toEqual(
        [titleBook.id, authorBook.id].sort(),
      );
      expect(byAuthor.body.data.items.map((book) => book.id).sort()).toEqual(
        [titleBook.id, authorBook.id].sort(),
      );
      expect(byIsbn.body.data.items.map((book) => book.id)).toEqual([
        isbnBook.id,
      ]);
    });

    it("filtre les livres disponibles avec available=true", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const marker = `Available${Date.now()}`;
      const availableBook = await createBook(accessToken, {
        title: `Disponible ${marker}`,
        copiesTotal: 2,
      });
      const unavailableBook = await createBook(accessToken, {
        title: `Indisponible ${marker}`,
        copiesTotal: 2,
      });
      await prisma.book.update({
        where: { id: unavailableBook.id },
        data: { copiesAvailable: 0 },
      });

      // Act
      const res = await withAuth(
        request(app)
          .get("/api/v1/books")
          .query({ search: marker, available: "true" }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body.data.items.map((book) => book.id)).toEqual([
        availableBook.id,
      ]);
      expect(res.body.data.meta.total).toBe(1);
    });

    it("refuse une pagination invalide (400 VALIDATION_ERROR)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).get("/api/v1/books").query({ limit: 101 }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "La limite ne peut pas dépasser 100.",
        data: null,
      });
    });
  });

  describe("GET /api/v1/books/:id", () => {
    it("retourne le détail d’un livre (200)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createBook(accessToken);

      // Act
      const res = await withAuth(
        request(app).get(`/api/v1/books/${created.id}`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: "Livre récupéré avec succès.",
        data: {
          id: created.id,
          title: created.title,
          author: created.author,
          isbn: created.isbn,
          copiesTotal: created.copiesTotal,
          copiesAvailable: created.copiesAvailable,
        },
      });
      expect(res.body.data.createdAt).toBeDefined();
      expect(res.body.data.updatedAt).toBeDefined();
    });

    it("renvoie 404 BOOK_NOT_FOUND pour un identifiant inconnu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).get(`/api/v1/books/${UNKNOWN_UUID}`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 404,
        message: "Livre introuvable.",
        data: null,
      });
    });

    it("renvoie 400 VALIDATION_ERROR pour un UUID invalide", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).get("/api/v1/books/not-a-uuid"),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        data: null,
      });
    });
  });

  describe("POST /api/v1/books", () => {
    it("crée un livre avec copiesAvailable égal à copiesTotal et un ISBN normalisé", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const isbn = uniqueIsbn();
      const formattedIsbn = `${isbn.slice(0, 3)}-${isbn.slice(3, 4)}-${isbn.slice(4, 6)}-${isbn.slice(6, 12)}-${isbn.slice(12)}`;

      // Act
      const res = await withAuth(
        request(app)
          .post("/api/v1/books")
          .send(
            buildBookPayload({
              isbn: formattedIsbn,
              copiesTotal: 3,
            }),
          ),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 201,
        message: "Livre créé avec succès.",
        data: {
          title: "Clean Code",
          author: "Robert C. Martin",
          isbn,
          copiesTotal: 3,
          copiesAvailable: 3,
        },
      });
      expect(res.body.data.id).toBeDefined();
      bookIds.push(res.body.data.id);

      const stored = await repositories.findBookById(
        res.body.data.id,
        views.BOOK_VIEW,
      );
      expect(stored.isbn).toBe(isbn);
    });

    it("applique copiesTotal à 1 par défaut", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const payload = buildBookPayload();
      delete payload.copiesTotal;
      delete payload.copiesAvailable;

      // Act
      const res = await withAuth(
        request(app).post("/api/v1/books").send(payload),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(201);
      expect(res.body.data.copiesTotal).toBe(1);
      expect(res.body.data.copiesAvailable).toBe(1);
      bookIds.push(res.body.data.id);
    });

    it("refuse un ISBN déjà présent, même sous une écriture normalisée différente (409 BOOK_ISBN_ALREADY_EXISTS)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const isbn = uniqueIsbn();
      await createBook(accessToken, { isbn });
      const formattedIsbn = `${isbn.slice(0, 3)}-${isbn.slice(3, 4)}-${isbn.slice(4, 6)}-${isbn.slice(6, 12)}-${isbn.slice(12)}`;

      // Act
      const res = await withAuth(
        request(app)
          .post("/api/v1/books")
          .send(buildBookPayload({ isbn: formattedIsbn })),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 409,
        message: "Un livre avec cet ISBN existe déjà.",
        data: null,
      });
    });

    it("refuse un corps invalide (400 VALIDATION_ERROR)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app)
          .post("/api/v1/books")
          .send({ title: "", author: "Auteur", isbn: "123", copiesTotal: 0 }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        data: null,
      });
    });
  });

  describe("PATCH /api/v1/books/:id", () => {
    it("applique une mise à jour partielle (200)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createBook(accessToken);

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/books/${created.id}`)
          .send({ title: "Clean Architecture" }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: "Livre mis à jour avec succès.",
        data: {
          id: created.id,
          title: "Clean Architecture",
          author: created.author,
          isbn: created.isbn,
          copiesTotal: created.copiesTotal,
          copiesAvailable: created.copiesAvailable,
        },
      });
    });

    it("accepte l’ISBN du livre courant sous une autre écriture et le normalise", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const isbn = uniqueIsbn();
      const created = await createBook(accessToken, { isbn });
      const formattedIsbn = `${isbn.slice(0, 3)}-${isbn.slice(3, 4)}-${isbn.slice(4, 6)}-${isbn.slice(6, 12)}-${isbn.slice(12)}`;

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/books/${created.id}`)
          .send({ isbn: formattedIsbn }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body.data.isbn).toBe(isbn);
    });

    it("refuse l’ISBN d’un autre livre (409 BOOK_ISBN_ALREADY_EXISTS)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const first = await createBook(accessToken);
      const second = await createBook(accessToken);

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/books/${second.id}`)
          .send({ isbn: first.isbn }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 409,
        message: "Un livre avec cet ISBN existe déjà.",
      });
    });

    it("conserve les exemplaires prêtés et recalcule copiesAvailable", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createBook(accessToken, { copiesTotal: 3 });
      await prisma.book.update({
        where: { id: created.id },
        data: { copiesAvailable: 1 },
      });
      await createLoanForBook(created.id);

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/books/${created.id}`)
          .send({ copiesTotal: 4 }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body.data.copiesTotal).toBe(4);
      expect(res.body.data.copiesAvailable).toBe(2);
    });

    it("refuse une copiesTotal inférieure aux exemplaires prêtés (409 BOOK_COPIES_BELOW_LOANED)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createBook(accessToken, { copiesTotal: 3 });
      await prisma.book.update({
        where: { id: created.id },
        data: { copiesAvailable: 1 },
      });
      await createLoanForBook(created.id);

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/books/${created.id}`)
          .send({ copiesTotal: 1 }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 409,
        message:
          "Le nombre total d'exemplaires ne peut pas être inférieur au nombre d'exemplaires prêtés.",
        data: null,
      });
    });

    it("renvoie 404 BOOK_NOT_FOUND pour un livre inconnu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/books/${UNKNOWN_UUID}`)
          .send({ title: "Nouveau titre" }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 404,
        message: "Livre introuvable.",
      });
    });
  });

  describe("DELETE /api/v1/books/:id", () => {
    it("supprime un livre sans prêt (204)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createBook(accessToken);

      // Act
      const res = await withAuth(
        request(app).delete(`/api/v1/books/${created.id}`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(204);
      expect(res.text).toBe("");

      const found = await repositories.findBookById(
        created.id,
        views.BOOK_VIEW,
      );
      expect(found).toBeNull();
    });

    it.each([LOAN_STATUS.ACTIVE, LOAN_STATUS.RETURNED])(
      "refuse la suppression si un prêt %s référence le livre (409 BOOK_HAS_LOANS)",
      async (status) => {
        // Arrange
        const { accessToken } = await createAuthenticatedUser();
        const created = await createBook(accessToken);
        await createLoanForBook(created.id, status);

        // Act
        const res = await withAuth(
          request(app).delete(`/api/v1/books/${created.id}`),
          accessToken,
        );

        // Assert
        expect(res.status).toBe(409);
        expect(res.body).toMatchObject({
          success: false,
          statusCode: 409,
          message: "Suppression impossible : des prêts référencent ce livre.",
          data: null,
        });
      },
    );

    it("renvoie 404 BOOK_NOT_FOUND pour un livre inconnu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).delete(`/api/v1/books/${UNKNOWN_UUID}`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 404,
        message: "Livre introuvable.",
      });
    });
  });
});
