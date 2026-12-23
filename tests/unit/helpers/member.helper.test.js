const { MEMBER_STATUS } = require("../../../src/constants");
const helpers = require("../../../src/helpers");
const repositories = require("../../../src/repositories");
const views = require("../../../src/views");
const errors = require("../../../src/errors");

describe("helpers/member.helper", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("listMembers", () => {
    it("retourne une page par défaut triée par nom avec les métadonnées", async () => {
      // Arrange
      const items = [{ id: "member-1", name: "Grace Hopper" }];
      const find = jest
        .spyOn(repositories, "findMembers")
        .mockResolvedValue(items);
      const count = jest
        .spyOn(repositories, "countMembers")
        .mockResolvedValue(21);

      // Act
      const result = await helpers.listMembers();

      // Assert
      expect(find).toHaveBeenCalledWith(
        {
          where: {},
          orderBy: { name: "asc" },
          skip: 0,
          take: 20,
        },
        views.MEMBER_VIEW,
      );
      expect(count).toHaveBeenCalledWith({});
      expect(result).toEqual({
        items,
        meta: { page: 1, limit: 20, total: 21, totalPages: 2 },
      });
    });

    it("construit la recherche insensible à la casse et le filtre statut", async () => {
      // Arrange
      const find = jest
        .spyOn(repositories, "findMembers")
        .mockResolvedValue([]);
      const count = jest
        .spyOn(repositories, "countMembers")
        .mockResolvedValue(0);

      // Act
      await helpers.listMembers({
        page: 2,
        limit: 10,
        search: "grace",
        status: MEMBER_STATUS.SUSPENDED,
      });

      // Assert
      const where = {
        OR: [
          { name: { contains: "grace", mode: "insensitive" } },
          { email: { contains: "grace", mode: "insensitive" } },
        ],
        status: MEMBER_STATUS.SUSPENDED,
      };
      expect(find).toHaveBeenCalledWith(
        {
          where,
          orderBy: { name: "asc" },
          skip: 10,
          take: 10,
        },
        views.MEMBER_VIEW,
      );
      expect(count).toHaveBeenCalledWith(where);
    });
  });

  describe("getMemberById", () => {
    it("retourne le membre trouvé avec MEMBER_VIEW", async () => {
      // Arrange
      const member = { id: "member-1", name: "Grace Hopper" };
      const find = jest
        .spyOn(repositories, "findMemberById")
        .mockResolvedValue(member);

      // Act
      const result = await helpers.getMemberById("member-1");

      // Assert
      expect(find).toHaveBeenCalledWith("member-1", views.MEMBER_VIEW);
      expect(result).toBe(member);
    });

    it("lève MEMBER_NOT_FOUND si le membre est absent", async () => {
      // Arrange
      jest.spyOn(repositories, "findMemberById").mockResolvedValue(null);

      // Act & Assert
      await expect(helpers.getMemberById("inconnu")).rejects.toMatchObject({
        statusCode: 404,
        errorCode: errors.ERROR_CODES.MEMBER_NOT_FOUND,
      });
    });
  });

  describe("prepareMemberCreation", () => {
    const data = {
      name: "Grace Hopper",
      email: "grace@example.com",
      phone: "+33123456789",
    };

    it("prépare le payload avec le statut ACTIVE", async () => {
      // Arrange
      const find = jest
        .spyOn(repositories, "findMembers")
        .mockResolvedValue([]);

      // Act
      const payload = await helpers.prepareMemberCreation(data);

      // Assert
      expect(find).toHaveBeenCalledWith(
        { where: { email: data.email }, skip: 0, take: 1 },
        views.MEMBER_SUMMARY_VIEW,
      );
      expect(payload).toEqual({
        name: data.name,
        email: data.email,
        phone: data.phone,
        status: MEMBER_STATUS.ACTIVE,
      });
    });

    it("accepte un membre sans téléphone", async () => {
      // Arrange
      jest.spyOn(repositories, "findMembers").mockResolvedValue([]);

      // Act
      const payload = await helpers.prepareMemberCreation({
        name: data.name,
        email: data.email,
      });

      // Assert
      expect(payload).toEqual({
        name: data.name,
        email: data.email,
        phone: undefined,
        status: MEMBER_STATUS.ACTIVE,
      });
    });

    it("lève MEMBER_EMAIL_ALREADY_EXISTS si l’email existe déjà", async () => {
      // Arrange
      jest.spyOn(repositories, "findMembers").mockResolvedValue([
        {
          id: "existing",
          email: data.email,
        },
      ]);

      // Act & Assert
      await expect(helpers.prepareMemberCreation(data)).rejects.toMatchObject({
        statusCode: 409,
        errorCode: errors.ERROR_CODES.MEMBER_EMAIL_ALREADY_EXISTS,
      });
    });
  });

  describe("prepareMemberUpdate", () => {
    const currentMember = {
      id: "member-1",
      name: "Grace Hopper",
      email: "grace@example.com",
      phone: "+33123456789",
      status: MEMBER_STATUS.ACTIVE,
    };

    it("prépare une mise à jour partielle du nom sans vérifier l’email", async () => {
      // Arrange
      jest
        .spyOn(repositories, "findMemberById")
        .mockResolvedValue(currentMember);
      const findByEmail = jest.spyOn(repositories, "findMembers");

      // Act
      const payload = await helpers.prepareMemberUpdate("member-1", {
        name: "Alan Turing",
      });

      // Assert
      expect(findByEmail).not.toHaveBeenCalled();
      expect(payload).toEqual({
        name: "Alan Turing",
        email: undefined,
        phone: undefined,
      });
    });

    it("conserve phone: null pour effacer le téléphone", async () => {
      // Arrange
      jest
        .spyOn(repositories, "findMemberById")
        .mockResolvedValue(currentMember);

      // Act
      const payload = await helpers.prepareMemberUpdate("member-1", {
        phone: null,
      });

      // Assert
      expect(payload).toEqual({
        name: undefined,
        email: undefined,
        phone: null,
      });
      expect(payload.phone).toBeNull();
    });

    it("accepte l’email du membre courant", async () => {
      // Arrange
      jest
        .spyOn(repositories, "findMemberById")
        .mockResolvedValue(currentMember);
      jest.spyOn(repositories, "findMembers").mockResolvedValue([
        {
          id: "member-1",
          email: "grace@example.com",
        },
      ]);

      // Act
      const payload = await helpers.prepareMemberUpdate("member-1", {
        email: "grace@example.com",
      });

      // Assert
      expect(payload.email).toBe("grace@example.com");
    });

    it("refuse l’email déjà utilisé par un autre membre", async () => {
      // Arrange
      jest
        .spyOn(repositories, "findMemberById")
        .mockResolvedValue(currentMember);
      jest.spyOn(repositories, "findMembers").mockResolvedValue([
        {
          id: "member-2",
          email: "alan@example.com",
        },
      ]);

      // Act & Assert
      await expect(
        helpers.prepareMemberUpdate("member-1", {
          email: "alan@example.com",
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: errors.ERROR_CODES.MEMBER_EMAIL_ALREADY_EXISTS,
      });
    });

    it("lève MEMBER_NOT_FOUND si le membre est absent", async () => {
      // Arrange
      jest.spyOn(repositories, "findMemberById").mockResolvedValue(null);

      // Act & Assert
      await expect(
        helpers.prepareMemberUpdate("inconnu", { name: "Nouveau" }),
      ).rejects.toMatchObject({
        statusCode: 404,
        errorCode: errors.ERROR_CODES.MEMBER_NOT_FOUND,
      });
    });
  });

  describe("prepareMemberStatusUpdate", () => {
    it("retourne le payload de statut pour un membre existant", async () => {
      // Arrange
      const find = jest
        .spyOn(repositories, "findMemberById")
        .mockResolvedValue({ id: "member-1", status: MEMBER_STATUS.ACTIVE });

      // Act
      const payload = await helpers.prepareMemberStatusUpdate("member-1", {
        status: MEMBER_STATUS.SUSPENDED,
      });

      // Assert
      expect(find).toHaveBeenCalledWith("member-1", views.MEMBER_VIEW);
      expect(payload).toEqual({ status: MEMBER_STATUS.SUSPENDED });
    });

    it("lève MEMBER_NOT_FOUND si le membre est absent", async () => {
      // Arrange
      jest.spyOn(repositories, "findMemberById").mockResolvedValue(null);

      // Act & Assert
      await expect(
        helpers.prepareMemberStatusUpdate("inconnu", {
          status: MEMBER_STATUS.SUSPENDED,
        }),
      ).rejects.toMatchObject({
        statusCode: 404,
        errorCode: errors.ERROR_CODES.MEMBER_NOT_FOUND,
      });
    });
  });

  describe("prepareMemberDeletion", () => {
    it("ne lève rien si le membre existe et n’a aucun prêt", async () => {
      // Arrange
      jest
        .spyOn(repositories, "findMemberById")
        .mockResolvedValue({ id: "member-1" });
      const count = jest
        .spyOn(repositories, "countLoansByMember")
        .mockResolvedValue(0);

      // Act
      await helpers.prepareMemberDeletion("member-1");

      // Assert
      expect(count).toHaveBeenCalledWith("member-1");
    });

    it("lève MEMBER_HAS_LOANS si des prêts référencent le membre", async () => {
      // Arrange
      jest
        .spyOn(repositories, "findMemberById")
        .mockResolvedValue({ id: "member-1" });
      jest.spyOn(repositories, "countLoansByMember").mockResolvedValue(1);

      // Act & Assert
      await expect(
        helpers.prepareMemberDeletion("member-1"),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: errors.ERROR_CODES.MEMBER_HAS_LOANS,
      });
    });

    it("lève MEMBER_NOT_FOUND si le membre est absent", async () => {
      // Arrange
      jest.spyOn(repositories, "findMemberById").mockResolvedValue(null);
      const count = jest.spyOn(repositories, "countLoansByMember");

      // Act & Assert
      await expect(
        helpers.prepareMemberDeletion("inconnu"),
      ).rejects.toMatchObject({
        statusCode: 404,
        errorCode: errors.ERROR_CODES.MEMBER_NOT_FOUND,
      });
      expect(count).not.toHaveBeenCalled();
    });
  });
});
