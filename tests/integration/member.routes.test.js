const request = require("supertest");

const app = require("../../src/app");
const repositories = require("../../src/repositories");
const { ROLE, MEMBER_STATUS, LOAN_STATUS } = require("../../src/constants");
const utils = require("../../src/utils");
const views = require("../../src/views");
const { prisma } = require("../../lib/prisma");
const { generateAccessToken } = require("../helpers/authToken.helper");
const { deleteUsers } = require("../helpers/db.helper");
const { buildMemberPayload } = require("../fixtures/members.fixture");
const { uniqueIsbn } = require("../fixtures/books.fixture");
const { uniqueEmail } = require("../fixtures/users.fixture");

const UNKNOWN_UUID = "00000000-0000-4000-8000-000000000000";

describe("API intégration — Members", () => {
  const userIds = [];
  const memberIds = [];
  const bookIds = [];
  const loanIds = [];

  const withAuth = (req, accessToken) =>
    req.set("Authorization", `Bearer ${accessToken}`);

  const createAuthenticatedUser = async (role = ROLE.LIBRARIAN) => {
    const user = await repositories.createUser(
      {
        name: "Utilisateur Members",
        email: uniqueEmail("members"),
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

  const createMember = async (accessToken, overrides = {}) => {
    const res = await withAuth(
      request(app).post("/api/v1/members").send(buildMemberPayload(overrides)),
      accessToken,
    );

    expect(res.status).toBe(201);
    memberIds.push(res.body.data.id);
    return res.body.data;
  };

  const createLoanForMember = async (memberId, status = LOAN_STATUS.ACTIVE) => {
    const book = await prisma.book.create({
      data: {
        title: "Livre Members",
        author: "Auteur Members",
        isbn: uniqueIsbn(),
        copiesTotal: 1,
        copiesAvailable: 0,
      },
    });
    bookIds.push(book.id);

    const loan = await prisma.loan.create({
      data: {
        bookId: book.id,
        memberId,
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
      ["GET /api/v1/members", (req) => req.get("/api/v1/members")],
      [
        "GET /api/v1/members/:id",
        (req) => req.get(`/api/v1/members/${UNKNOWN_UUID}`),
      ],
      [
        "POST /api/v1/members",
        (req) => req.post("/api/v1/members").send(buildMemberPayload()),
      ],
      [
        "PATCH /api/v1/members/:id",
        (req) =>
          req
            .patch(`/api/v1/members/${UNKNOWN_UUID}`)
            .send({ name: "Alan Turing" }),
      ],
      [
        "PATCH /api/v1/members/:id/status",
        (req) =>
          req
            .patch(`/api/v1/members/${UNKNOWN_UUID}/status`)
            .send({ status: MEMBER_STATUS.SUSPENDED }),
      ],
      [
        "DELETE /api/v1/members/:id",
        (req) => req.delete(`/api/v1/members/${UNKNOWN_UUID}`),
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
      "%s peut lister et créer un membre",
      async (role) => {
        // Arrange
        const { accessToken } = await createAuthenticatedUser(role);

        // Act
        const list = await withAuth(
          request(app).get("/api/v1/members"),
          accessToken,
        );
        const created = await withAuth(
          request(app).post("/api/v1/members").send(buildMemberPayload()),
          accessToken,
        );

        // Assert
        expect(list.status).toBe(200);
        expect(created.status).toBe(201);
        memberIds.push(created.body.data.id);
      },
    );
  });

  describe("GET /api/v1/members", () => {
    it("pagine et trie les membres par nom croissant", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const marker = `Pagination${Date.now()}`;
      await createMember(accessToken, { name: `Gamma ${marker}` });
      await createMember(accessToken, { name: `Alpha ${marker}` });
      await createMember(accessToken, { name: `Beta ${marker}` });

      // Act
      const firstPage = await withAuth(
        request(app)
          .get("/api/v1/members")
          .query({ search: marker, page: 1, limit: 2 }),
        accessToken,
      );
      const secondPage = await withAuth(
        request(app)
          .get("/api/v1/members")
          .query({ search: marker, page: 2, limit: 2 }),
        accessToken,
      );

      // Assert
      expect(firstPage.status).toBe(200);
      expect(firstPage.body.data.items.map((member) => member.name)).toEqual([
        `Alpha ${marker}`,
        `Beta ${marker}`,
      ]);
      expect(firstPage.body.data.meta).toEqual({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
      expect(secondPage.body.data.items.map((member) => member.name)).toEqual([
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
      await createMember(accessToken, { name: `Membre ${marker}` });

      // Act
      const res = await withAuth(
        request(app).get("/api/v1/members").query({ search: marker }),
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

    it("recherche sans tenir compte de la casse sur name et email", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const nameMarker = `NameSearch${Date.now()}x`;
      const emailMarker = `emailsearch${Date.now()}x`;
      const nameMember = await createMember(accessToken, {
        name: `Grace ${nameMarker}`,
      });
      const emailMember = await createMember(accessToken, {
        name: "Alan Turing",
        email: `${emailMarker}@example.com`,
      });

      // Act
      const byName = await withAuth(
        request(app)
          .get("/api/v1/members")
          .query({ search: nameMarker.toLowerCase() }),
        accessToken,
      );
      const byEmail = await withAuth(
        request(app)
          .get("/api/v1/members")
          .query({ search: emailMarker.toUpperCase() }),
        accessToken,
      );

      // Assert
      expect(byName.status).toBe(200);
      expect(byName.body.data.items.map((member) => member.id)).toEqual([
        nameMember.id,
      ]);
      expect(byEmail.status).toBe(200);
      expect(byEmail.body.data.items.map((member) => member.id)).toEqual([
        emailMember.id,
      ]);
    });

    it("filtre les membres par statut", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const marker = `Statut${Date.now()}`;
      const active = await createMember(accessToken, {
        name: `Actif ${marker}`,
      });
      const suspended = await createMember(accessToken, {
        name: `Suspendu ${marker}`,
      });
      await withAuth(
        request(app)
          .patch(`/api/v1/members/${suspended.id}/status`)
          .send({ status: MEMBER_STATUS.SUSPENDED }),
        accessToken,
      );

      // Act
      const suspendedRes = await withAuth(
        request(app)
          .get("/api/v1/members")
          .query({ search: marker, status: MEMBER_STATUS.SUSPENDED }),
        accessToken,
      );
      const activeRes = await withAuth(
        request(app)
          .get("/api/v1/members")
          .query({ search: marker, status: MEMBER_STATUS.ACTIVE }),
        accessToken,
      );

      // Assert
      expect(suspendedRes.status).toBe(200);
      expect(suspendedRes.body.data.items.map((member) => member.id)).toEqual([
        suspended.id,
      ]);
      expect(activeRes.status).toBe(200);
      expect(activeRes.body.data.items.map((member) => member.id)).toEqual([
        active.id,
      ]);
    });

    it("refuse une pagination invalide (400 VALIDATION_ERROR)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).get("/api/v1/members").query({ limit: 101 }),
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

  describe("GET /api/v1/members/:id", () => {
    it("retourne le détail d’un membre (200)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createMember(accessToken);

      // Act
      const res = await withAuth(
        request(app).get(`/api/v1/members/${created.id}`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: "Membre récupéré avec succès.",
        data: {
          id: created.id,
          name: created.name,
          email: created.email,
          phone: created.phone,
          status: MEMBER_STATUS.ACTIVE,
        },
      });
      expect(res.body.data.createdAt).toBeDefined();
      expect(res.body.data.updatedAt).toBeDefined();
    });

    it("renvoie 404 MEMBER_NOT_FOUND pour un identifiant inconnu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).get(`/api/v1/members/${UNKNOWN_UUID}`),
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
        request(app).get("/api/v1/members/not-a-uuid"),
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

  describe("POST /api/v1/members", () => {
    it("crée un membre ACTIVE avec email normalisé et phone optionnel", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const localPart = `grace.${Date.now()}`;
      const normalizedEmail = `${localPart}@example.com`;

      // Act
      const res = await withAuth(
        request(app)
          .post("/api/v1/members")
          .send({
            name: "  Grace Hopper  ",
            email: `  ${localPart.toUpperCase()}@Example.COM  `,
          }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 201,
        message: "Membre créé avec succès.",
        data: {
          name: "Grace Hopper",
          email: normalizedEmail,
          phone: null,
          status: MEMBER_STATUS.ACTIVE,
        },
      });
      expect(res.body.data.id).toBeDefined();
      memberIds.push(res.body.data.id);

      const stored = await repositories.findMemberById(
        res.body.data.id,
        views.MEMBER_VIEW,
      );
      expect(stored.email).toBe(normalizedEmail);
    });

    it("refuse un email déjà présent, même avec une casse ou des espaces différents (409 MEMBER_EMAIL_ALREADY_EXISTS)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const existing = await createMember(accessToken);

      // Act
      const res = await withAuth(
        request(app)
          .post("/api/v1/members")
          .send(
            buildMemberPayload({
              email: `  ${existing.email.toUpperCase()}  `,
            }),
          ),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 409,
        message: "Un membre avec cet email existe déjà.",
        data: null,
      });
    });

    it("refuse un corps invalide (400 VALIDATION_ERROR)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).post("/api/v1/members").send({
          name: "A",
          email: "pas-un-email",
          phone: "abc",
        }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Le nom doit contenir au moins 2 caractères.",
        data: null,
      });
    });
  });

  describe("PATCH /api/v1/members/:id", () => {
    it("applique une mise à jour partielle du nom sans modifier les autres champs", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createMember(accessToken);

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/members/${created.id}`)
          .send({ name: "Alan Turing" }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: "Membre mis à jour avec succès.",
        data: {
          id: created.id,
          name: "Alan Turing",
          email: created.email,
          phone: created.phone,
          status: created.status,
        },
      });
    });

    it("met à jour email (normalisé) et phone", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createMember(accessToken);
      const nextEmail = `updated.${Date.now()}@example.com`;

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/members/${created.id}`)
          .send({
            email: `  ${nextEmail.toUpperCase()}  `,
            phone: "+33612345678",
          }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        id: created.id,
        name: created.name,
        email: nextEmail,
        phone: "+33612345678",
      });
    });

    it("efface le téléphone avec phone: null", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createMember(accessToken);

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/members/${created.id}`)
          .send({ phone: null }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        id: created.id,
        name: created.name,
        email: created.email,
        phone: null,
      });
    });

    it("accepte l’email du membre courant", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createMember(accessToken);

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/members/${created.id}`)
          .send({ email: created.email.toUpperCase() }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body.data.email).toBe(created.email);
    });

    it("refuse l’email d’un autre membre (409 MEMBER_EMAIL_ALREADY_EXISTS)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const first = await createMember(accessToken);
      const second = await createMember(accessToken);

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/members/${second.id}`)
          .send({ email: first.email }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 409,
        message: "Un membre avec cet email existe déjà.",
        data: null,
      });
    });

    it("renvoie 404 MEMBER_NOT_FOUND pour un membre inconnu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/members/${UNKNOWN_UUID}`)
          .send({ name: "Nouveau nom" }),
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

    it("refuse un corps vide (400 VALIDATION_ERROR)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createMember(accessToken);

      // Act
      const res = await withAuth(
        request(app).patch(`/api/v1/members/${created.id}`).send({}),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Au moins un champ doit être fourni pour la mise à jour.",
        data: null,
      });
    });
  });

  describe("PATCH /api/v1/members/:id/status", () => {
    it("suspend un membre (200 SUSPENDED)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createMember(accessToken);

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/members/${created.id}/status`)
          .send({ status: MEMBER_STATUS.SUSPENDED }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        statusCode: 200,
        message: "Statut du membre mis à jour avec succès.",
        data: {
          id: created.id,
          status: MEMBER_STATUS.SUSPENDED,
        },
      });
    });

    it("réactive un membre suspendu (200 ACTIVE)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createMember(accessToken);
      await withAuth(
        request(app)
          .patch(`/api/v1/members/${created.id}/status`)
          .send({ status: MEMBER_STATUS.SUSPENDED }),
        accessToken,
      );

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/members/${created.id}/status`)
          .send({ status: MEMBER_STATUS.ACTIVE }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        id: created.id,
        status: MEMBER_STATUS.ACTIVE,
      });
    });

    it("refuse un statut invalide (400 VALIDATION_ERROR)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createMember(accessToken);

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/members/${created.id}/status`)
          .send({ status: "INACTIVE" }),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        statusCode: 400,
        message: "Le statut doit être ACTIVE ou SUSPENDED.",
        data: null,
      });
    });

    it("renvoie 404 MEMBER_NOT_FOUND pour un membre inconnu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app)
          .patch(`/api/v1/members/${UNKNOWN_UUID}/status`)
          .send({ status: MEMBER_STATUS.SUSPENDED }),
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
  });

  describe("DELETE /api/v1/members/:id", () => {
    it("supprime un membre sans prêt (204)", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();
      const created = await createMember(accessToken);

      // Act
      const res = await withAuth(
        request(app).delete(`/api/v1/members/${created.id}`),
        accessToken,
      );

      // Assert
      expect(res.status).toBe(204);
      expect(res.text).toBe("");

      const found = await repositories.findMemberById(
        created.id,
        views.MEMBER_VIEW,
      );
      expect(found).toBeNull();
    });

    it.each([LOAN_STATUS.ACTIVE, LOAN_STATUS.RETURNED])(
      "refuse la suppression si un prêt %s référence le membre (409 MEMBER_HAS_LOANS)",
      async (status) => {
        // Arrange
        const { accessToken } = await createAuthenticatedUser();
        const created = await createMember(accessToken);
        await createLoanForMember(created.id, status);

        // Act
        const res = await withAuth(
          request(app).delete(`/api/v1/members/${created.id}`),
          accessToken,
        );

        // Assert
        expect(res.status).toBe(409);
        expect(res.body).toMatchObject({
          success: false,
          statusCode: 409,
          message: "Suppression impossible : des prêts référencent ce membre.",
          data: null,
        });
      },
    );

    it("renvoie 404 MEMBER_NOT_FOUND pour un membre inconnu", async () => {
      // Arrange
      const { accessToken } = await createAuthenticatedUser();

      // Act
      const res = await withAuth(
        request(app).delete(`/api/v1/members/${UNKNOWN_UUID}`),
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
  });
});
