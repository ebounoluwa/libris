const request = require("supertest");

const app = require("../../src/app");
const config = require("../../src/config");
const repositories = require("../../src/repositories");
const { ROLE, MEMBER_STATUS, LOAN_STATUS } = require("../../src/constants");
const utils = require("../../src/utils");
const views = require("../../src/views");
const { prisma } = require("../../lib/prisma");
const { generateAccessToken } = require("../helpers/authToken.helper");
const { deleteUsers } = require("../helpers/db.helper");
const { buildBookPayload } = require("../fixtures/books.fixture");
const { buildMemberPayload } = require("../fixtures/members.fixture");
const { uniqueEmail } = require("../fixtures/users.fixture");

const UNKNOWN_UUID = "00000000-0000-4000-8000-000000000000";
const DAY_MS = 24 * 60 * 60 * 1000;

describe("API intégration — Loans", () => {
  const userIds = [];
  const memberIds = [];
  const bookIds = [];
  const loanIds = [];

  const withAuth = (req, accessToken) =>
    req.set("Authorization", `Bearer ${accessToken}`);

  const createAuthenticatedUser = async (role = ROLE.LIBRARIAN) => {
    const user = await repositories.createUser(
      {
        name: "Utilisateur Loans",
        email: uniqueEmail("loans"),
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

  const createBook = async (overrides = {}) => {
    const payload = buildBookPayload(overrides);
    const copiesAvailable = overrides.copiesAvailable ?? payload.copiesTotal;
    const book = await repositories.createBook(
      { ...payload, copiesAvailable },
      views.BOOK_VIEW,
    );
    bookIds.push(book.id);
    return book;
  };

  const createMember = async (overrides = {}) => {
    const payload = buildMemberPayload(overrides);
    const member = await repositories.createMember(
      { ...payload, status: overrides.status ?? MEMBER_STATUS.ACTIVE },
      views.MEMBER_VIEW,
    );
    memberIds.push(member.id);
    return member;
  };

  const createLoan = async ({
    bookId,
    memberId,
    status = LOAN_STATUS.ACTIVE,
    borrowedAt = new Date(),
    dueAt,
    returnedAt,
    fineAmount = 0,
  }) => {
    const loan = await prisma.loan.create({
      data: {
        bookId,
        memberId,
        status,
        borrowedAt,
        dueAt: dueAt ?? utils.addDays(borrowedAt, config.loans.durationDays),
        returnedAt:
          returnedAt !== undefined
            ? returnedAt
            : status === LOAN_STATUS.RETURNED
              ? new Date()
              : null,
        fineAmount,
      },
    });
    loanIds.push(loan.id);
    return loan;
  };

  const postLoan = async (accessToken, payload) => {
    const res = await withAuth(
      request(app).post("/api/v1/loans").send(payload),
      accessToken,
    );

    if (res.status === 201) {
      loanIds.push(res.body.data.id);
    }

    return res;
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
      ["GET /api/v1/loans", (req) => req.get("/api/v1/loans")],
      [
        "GET /api/v1/loans/:id",
        (req) => req.get(`/api/v1/loans/${UNKNOWN_UUID}`),
      ],
      [
        "POST /api/v1/loans",
        (req) =>
          req.post("/api/v1/loans").send({
            bookId: UNKNOWN_UUID,
            memberId: UNKNOWN_UUID,
          }),
      ],
      [
        "POST /api/v1/loans/:id/return",
        (req) => req.post(`/api/v1/loans/${UNKNOWN_UUID}/return`),
      ],
      [
        "GET /api/v1/members/:id/loans",
        (req) => req.get(`/api/v1/members/${UNKNOWN_UUID}/loans`),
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
      "%s peut lister les prêts et l'historique d'un membre",
      async (role) => {
        // Arrange
        const { accessToken } = await createAuthenticatedUser(role);
        const member = await createMember();

        // Act
        const list = await withAuth(
          request(app).get("/api/v1/loans"),
          accessToken,
        );
        const history = await withAuth(
          request(app).get(`/api/v1/members/${member.id}/loans`),
          accessToken,
        );

        // Assert
        expect(list.status).toBe(200);
        expect(history.status).toBe(200);
      },
    );
  });

  describe("POST /api/v1/loans", () => {
    it("crée un prêt ACTIVE, calcule l'échéance et décrémente le stock (201)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const book = await createBook({ copiesTotal: 2 });
      const member = await createMember();
      const before = Date.now();

      // Act
      const res = await postLoan(accessToken, {
        bookId: book.id,
        memberId: member.id,
      });

      // Assert
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 201,
        message: "Prêt créé avec succès.",
        data: {
          bookId: book.id,
          memberId: member.id,
          status: LOAN_STATUS.ACTIVE,
          returnedAt: null,
          fineAmount: "0.00",
          book: {
            id: book.id,
            title: book.title,
            author: book.author,
            isbn: book.isbn,
          },
          member: {
            id: member.id,
            name: member.name,
            email: member.email,
          },
        },
      });
      expect(res.body.data.id).toBeDefined();
      const borrowedAt = new Date(res.body.data.borrowedAt);
      const dueAt = new Date(res.body.data.dueAt);
      expect(borrowedAt.getTime()).toBeGreaterThanOrEqual(before);
      expect(dueAt.getTime() - borrowedAt.getTime()).toBe(
        config.loans.durationDays * DAY_MS,
      );

      const storedBook = await repositories.findBookById(
        book.id,
        views.BOOK_VIEW,
      );
      expect(storedBook.copiesAvailable).toBe(1);
    });

    it("refuse un identifiant invalide (400 VALIDATION_ERROR)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await postLoan(accessToken, {
        bookId: "pas-un-uuid",
        memberId: "pas-un-uuid",
      });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "L'identifiant du livre doit être un UUID valide.",
        data: null,
      });
    });

    it("renvoie 404 MEMBER_NOT_FOUND pour un membre inconnu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const book = await createBook();

      // Act
      const res = await postLoan(accessToken, {
        bookId: book.id,
        memberId: UNKNOWN_UUID,
      });

      // Assert
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 404,
        message: "Membre introuvable.",
        data: null,
      });
    });

    it("renvoie 409 MEMBER_SUSPENDED pour un membre suspendu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const book = await createBook();
      const member = await createMember({ status: MEMBER_STATUS.SUSPENDED });

      // Act
      const res = await postLoan(accessToken, {
        bookId: book.id,
        memberId: member.id,
      });

      // Assert
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 409,
        message: "Ce membre est suspendu.",
        data: null,
      });
    });

    it("renvoie 404 BOOK_NOT_FOUND pour un livre inconnu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const member = await createMember();

      // Act
      const res = await postLoan(accessToken, {
        bookId: UNKNOWN_UUID,
        memberId: member.id,
      });

      // Assert
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 404,
        message: "Livre introuvable.",
        data: null,
      });
    });

    it.each([LOAN_STATUS.ACTIVE, LOAN_STATUS.OVERDUE])(
      "refuse un doublon lorsqu'un prêt %s existe déjà (409 LOAN_ALREADY_ACTIVE)",
      async (status) => {
        // Arrange
        const { accessToken } = await createAuthenticatedUser();
        const book = await createBook({ copiesTotal: 2 });
        const member = await createMember();
        await createLoan({ bookId: book.id, memberId: member.id, status });

        // Act
        const res = await postLoan(accessToken, {
          bookId: book.id,
          memberId: member.id,
        });

        // Assert
        expect(res.status).toBe(409);
        expect(res.body).toMatchObject({
          success: false,
          statusCode: 409,
          message: "Ce membre a déjà un prêt actif pour ce livre.",
          data: null,
        });
        const storedBook = await repositories.findBookById(
          book.id,
          views.BOOK_VIEW,
        );
        expect(storedBook.copiesAvailable).toBe(2);
      },
    );

    it("refuse le quota maximal de prêts actifs (409 LOAN_QUOTA_EXCEEDED)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const member = await createMember();

      for (let index = 0; index < config.loans.maxActivePerMember; index += 1) {
        const borrowedBook = await createBook({ copiesTotal: 1 });
        await createLoan({
          bookId: borrowedBook.id,
          memberId: member.id,
          status: index % 2 === 0 ? LOAN_STATUS.ACTIVE : LOAN_STATUS.OVERDUE,
        });
      }

      const extraBook = await createBook({ copiesTotal: 1 });

      // Act
      const res = await postLoan(accessToken, {
        bookId: extraBook.id,
        memberId: member.id,
      });

      // Assert
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 409,
        message: "Quota maximal de prêts actifs atteint pour ce membre.",
        data: null,
      });
      const storedBook = await repositories.findBookById(
        extraBook.id,
        views.BOOK_VIEW,
      );
      expect(storedBook.copiesAvailable).toBe(1);
    });

    it("refuse un livre sans exemplaire disponible (409 BOOK_UNAVAILABLE)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const book = await createBook({ copiesTotal: 1, copiesAvailable: 0 });
      const member = await createMember();

      // Act
      const res = await postLoan(accessToken, {
        bookId: book.id,
        memberId: member.id,
      });

      // Assert
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 409,
        message: "Aucun exemplaire disponible pour ce livre.",
        data: null,
      });
      const loanCount = await repositories.countLoans({ bookId: book.id });
      expect(loanCount).toBe(0);
    });
  });

  describe("POST /api/v1/loans/:id/return", () => {
    it("enregistre un retour sans retard avec une amende nulle et restaure le stock (200)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const book = await createBook({ copiesTotal: 2 });
      const member = await createMember();
      const created = await postLoan(accessToken, {
        bookId: book.id,
        memberId: member.id,
      });
      expect(created.status).toBe(201);

      // Act
      const res = await withAuth(
        request(app).post(`/api/v1/loans/${created.body.data.id}/return`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: "Retour du prêt enregistré avec succès.",
        data: {
          id: created.body.data.id,
          bookId: book.id,
          memberId: member.id,
          status: LOAN_STATUS.RETURNED,
          fineAmount: "0.00",
          book: { id: book.id },
          member: { id: member.id },
        },
      });
      expect(res.body.data.returnedAt).toBeDefined();
      const storedBook = await repositories.findBookById(
        book.id,
        views.BOOK_VIEW,
      );
      expect(storedBook.copiesAvailable).toBe(2);
    });

    it("calcule l'amende au jour entamé pour un prêt ACTIVE dont l'échéance est dépassée (200)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const book = await createBook({ copiesTotal: 1, copiesAvailable: 0 });
      const member = await createMember();
      const dueAt = new Date(Date.now() - 2 * DAY_MS - 2 * 60 * 60 * 1000);
      const borrowedAt = utils.addDays(dueAt, -config.loans.durationDays);
      const loan = await createLoan({
        bookId: book.id,
        memberId: member.id,
        status: LOAN_STATUS.ACTIVE,
        borrowedAt,
        dueAt,
      });
      const expectedFine = utils.formatMoney(3 * config.loans.finePerDay);

      // Act
      const res = await withAuth(
        request(app).post(`/api/v1/loans/${loan.id}/return`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        id: loan.id,
        status: LOAN_STATUS.RETURNED,
        fineAmount: expectedFine,
      });
      const storedLoan = await prisma.loan.findUnique({
        where: { id: loan.id },
      });
      expect(storedLoan.status).toBe(LOAN_STATUS.RETURNED);
      expect(Number(storedLoan.fineAmount)).toBeCloseTo(
        3 * config.loans.finePerDay,
        2,
      );
      const storedBook = await repositories.findBookById(
        book.id,
        views.BOOK_VIEW,
      );
      expect(storedBook.copiesAvailable).toBe(1);
    });

    it("refuse un second retour et ne réincrémente pas le stock deux fois (409 LOAN_ALREADY_RETURNED)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const book = await createBook({ copiesTotal: 1, copiesAvailable: 0 });
      const member = await createMember();
      const loan = await createLoan({
        bookId: book.id,
        memberId: member.id,
      });
      const firstReturn = await withAuth(
        request(app).post(`/api/v1/loans/${loan.id}/return`),
        accessToken,
      );
      expect(firstReturn.status).toBe(200);

      // Act
      const res = await withAuth(
        request(app).post(`/api/v1/loans/${loan.id}/return`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 409,
        message: "Ce prêt a déjà été retourné.",
        data: null,
      });
      const storedBook = await repositories.findBookById(
        book.id,
        views.BOOK_VIEW,
      );
      expect(storedBook.copiesAvailable).toBe(1);
    });

    it("renvoie 404 LOAN_NOT_FOUND pour un prêt inconnu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).post(`/api/v1/loans/${UNKNOWN_UUID}/return`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 404,
        message: "Prêt introuvable.",
        data: null,
      });
    });

    it("renvoie 400 VALIDATION_ERROR pour un UUID invalide", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).post("/api/v1/loans/not-a-uuid/return"),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "L'identifiant du prêt doit être un UUID valide.",
        data: null,
      });
    });
  });

  describe("GET /api/v1/loans", () => {
    it("liste, trie par date d'emprunt décroissante et pagine avec les métadonnées", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const book = await createBook({ copiesTotal: 5 });
      const member = await createMember();
      const now = Date.now();
      const oldest = await createLoan({
        bookId: book.id,
        memberId: member.id,
        status: LOAN_STATUS.RETURNED,
        borrowedAt: new Date(now - 3 * DAY_MS),
        fineAmount: 2.25,
      });
      const middle = await createLoan({
        bookId: book.id,
        memberId: member.id,
        status: LOAN_STATUS.OVERDUE,
        borrowedAt: new Date(now - 2 * DAY_MS),
        fineAmount: 0,
      });
      const newest = await createLoan({
        bookId: book.id,
        memberId: member.id,
        status: LOAN_STATUS.ACTIVE,
        borrowedAt: new Date(now - 1 * DAY_MS),
        fineAmount: 0,
      });

      // Act
      const firstPage = await withAuth(
        request(app).get("/api/v1/loans").query({
          memberId: member.id,
          bookId: book.id,
          page: 1,
          limit: 2,
        }),
        accessToken,
      );
      const secondPage = await withAuth(
        request(app).get("/api/v1/loans").query({
          memberId: member.id,
          bookId: book.id,
          page: 2,
          limit: 2,
        }),
        accessToken,
      );
      const defaults = await withAuth(
        request(app).get("/api/v1/loans").query({
          memberId: member.id,
          bookId: book.id,
        }),
        accessToken,
      );

      // Assert
      expect(firstPage.status).toBe(200);
      expect(firstPage.body.data.items.map((loan) => loan.id)).toEqual([
        newest.id,
        middle.id,
      ]);
      expect(firstPage.body.data.meta).toEqual({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
      expect(firstPage.body.data.items[0]).toMatchObject({
        fineAmount: "0.00",
        book: { id: book.id, title: book.title },
        member: { id: member.id, name: member.name },
      });
      expect(secondPage.body.data.items.map((loan) => loan.id)).toEqual([
        oldest.id,
      ]);
      expect(secondPage.body.data.items[0].fineAmount).toBe("2.25");
      expect(defaults.body.data.meta).toEqual({
        page: 1,
        limit: 20,
        total: 3,
        totalPages: 1,
      });
    });

    it("filtre par statut, membre et livre", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const firstMember = await createMember();
      const secondMember = await createMember();
      const firstBook = await createBook({ copiesTotal: 5 });
      const secondBook = await createBook({ copiesTotal: 5 });
      const activeLoan = await createLoan({
        bookId: firstBook.id,
        memberId: firstMember.id,
        status: LOAN_STATUS.ACTIVE,
      });
      const returnedLoan = await createLoan({
        bookId: secondBook.id,
        memberId: firstMember.id,
        status: LOAN_STATUS.RETURNED,
      });
      const overdueLoan = await createLoan({
        bookId: firstBook.id,
        memberId: secondMember.id,
        status: LOAN_STATUS.OVERDUE,
      });

      // Act
      const byStatus = await withAuth(
        request(app)
          .get("/api/v1/loans")
          .query({ status: LOAN_STATUS.OVERDUE }),
        accessToken,
      );
      const byMember = await withAuth(
        request(app).get("/api/v1/loans").query({ memberId: firstMember.id }),
        accessToken,
      );
      const byBook = await withAuth(
        request(app).get("/api/v1/loans").query({ bookId: firstBook.id }),
        accessToken,
      );
      const combined = await withAuth(
        request(app).get("/api/v1/loans").query({
          memberId: firstMember.id,
          status: LOAN_STATUS.RETURNED,
        }),
        accessToken,
      );

      // Assert
      const idsOf = (res) => res.body.data.items.map((loan) => loan.id);
      expect(byStatus.status).toBe(200);
      expect(idsOf(byStatus)).toEqual([overdueLoan.id]);
      expect(byStatus.body.data.meta.total).toBe(1);
      expect(idsOf(byMember).sort()).toEqual(
        [activeLoan.id, returnedLoan.id].sort(),
      );
      expect(idsOf(byBook).sort()).toEqual(
        [activeLoan.id, overdueLoan.id].sort(),
      );
      expect(idsOf(combined)).toEqual([returnedLoan.id]);
    });

    it("refuse une query invalide (400 VALIDATION_ERROR)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const invalidStatus = await withAuth(
        request(app).get("/api/v1/loans").query({ status: "ARCHIVED" }),
        accessToken,
      );
      const invalidLimit = await withAuth(
        request(app).get("/api/v1/loans").query({ limit: 101 }),
        accessToken,
      );

      // Assert
      expect(invalidStatus.status).toBe(400);
      expect(invalidStatus.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Le statut doit être ACTIVE, RETURNED ou OVERDUE.",
        data: null,
      });
      expect(invalidLimit.status).toBe(400);
      expect(invalidLimit.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "La limite ne peut pas dépasser 100.",
        data: null,
      });
    });
  });

  describe("GET /api/v1/loans/:id", () => {
    it("retourne le détail d'un prêt avec l'amende formatée (200)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const book = await createBook({ copiesTotal: 2 });
      const member = await createMember();
      const loan = await createLoan({
        bookId: book.id,
        memberId: member.id,
        status: LOAN_STATUS.RETURNED,
        fineAmount: 1.5,
      });

      // Act
      const res = await withAuth(
        request(app).get(`/api/v1/loans/${loan.id}`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: "Prêt récupéré avec succès.",
        data: {
          id: loan.id,
          bookId: book.id,
          memberId: member.id,
          status: LOAN_STATUS.RETURNED,
          fineAmount: "1.50",
          book: {
            id: book.id,
            title: book.title,
            author: book.author,
            isbn: book.isbn,
          },
          member: {
            id: member.id,
            name: member.name,
            email: member.email,
          },
        },
      });
    });

    it("renvoie 404 LOAN_NOT_FOUND pour un prêt inconnu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).get(`/api/v1/loans/${UNKNOWN_UUID}`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 404,
        message: "Prêt introuvable.",
        data: null,
      });
    });

    it("renvoie 400 VALIDATION_ERROR pour un UUID invalide", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).get("/api/v1/loans/not-a-uuid"),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "L'identifiant du prêt doit être un UUID valide.",
        data: null,
      });
    });
  });

  describe("GET /api/v1/members/:id/loans", () => {
    it("retourne l'historique paginé et filtrable d'un membre avec les amendes formatées", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const member = await createMember();
      const otherMember = await createMember();
      const book = await createBook({ copiesTotal: 5 });
      const now = Date.now();
      const olderReturned = await createLoan({
        bookId: book.id,
        memberId: member.id,
        status: LOAN_STATUS.RETURNED,
        borrowedAt: new Date(now - 2 * DAY_MS),
        fineAmount: 1.5,
      });
      const newerActive = await createLoan({
        bookId: book.id,
        memberId: member.id,
        status: LOAN_STATUS.ACTIVE,
        borrowedAt: new Date(now - 1 * DAY_MS),
        fineAmount: 0,
      });
      await createLoan({
        bookId: book.id,
        memberId: otherMember.id,
        status: LOAN_STATUS.ACTIVE,
        borrowedAt: new Date(now),
      });

      // Act
      const firstPage = await withAuth(
        request(app).get(`/api/v1/members/${member.id}/loans`).query({
          page: 1,
          limit: 1,
        }),
        accessToken,
      );
      const secondPage = await withAuth(
        request(app).get(`/api/v1/members/${member.id}/loans`).query({
          page: 2,
          limit: 1,
        }),
        accessToken,
      );
      const returnedOnly = await withAuth(
        request(app)
          .get(`/api/v1/members/${member.id}/loans`)
          .query({ status: LOAN_STATUS.RETURNED }),
        accessToken,
      );
      const forbiddenFilter = await withAuth(
        request(app)
          .get(`/api/v1/members/${member.id}/loans`)
          .query({ memberId: otherMember.id }),
        accessToken,
      );

      // Assert
      expect(firstPage.status).toBe(200);
      expect(firstPage.body.data.items.map((loan) => loan.id)).toEqual([
        newerActive.id,
      ]);
      expect(firstPage.body.data.items[0].fineAmount).toBe("0.00");
      expect(firstPage.body.data.meta).toEqual({
        page: 1,
        limit: 1,
        total: 2,
        totalPages: 2,
      });
      expect(secondPage.body.data.items.map((loan) => loan.id)).toEqual([
        olderReturned.id,
      ]);
      expect(secondPage.body.data.items[0].fineAmount).toBe("1.50");
      expect(returnedOnly.status).toBe(200);
      expect(returnedOnly.body.data.items.map((loan) => loan.id)).toEqual([
        olderReturned.id,
      ]);
      expect(forbiddenFilter.status).toBe(400);
      expect(forbiddenFilter.body).toMatchObject({
        success: false,
        statusCode: 400,
        data: null,
      });
    });

    it("renvoie 404 MEMBER_NOT_FOUND pour un membre inconnu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).get(`/api/v1/members/${UNKNOWN_UUID}/loans`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 404,
        message: "Membre introuvable.",
        data: null,
      });
    });

    it("renvoie 400 VALIDATION_ERROR pour un UUID invalide", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).get("/api/v1/members/not-a-uuid/loans"),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "L'identifiant du membre doit être un UUID valide.",
        data: null,
      });
    });
  });
});
