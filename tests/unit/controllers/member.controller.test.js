const { MEMBER_STATUS } = require("../../../src/constants");
const controllers = require("../../../src/controllers");
const services = require("../../../src/services");
const { buildRes } = require("../../helpers/http.helper");

describe("controllers/member.controller", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("répond 200 avec la liste paginée des membres", async () => {
    // Arrange
    const page = {
      items: [{ id: "member-1", name: "Grace Hopper" }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    };
    const list = jest.spyOn(services, "listMembers").mockResolvedValue(page);
    const req = { query: { page: "1", limit: "20" } };
    const res = buildRes();

    // Act
    await controllers.listMembers(req, res);

    // Assert
    expect(list).toHaveBeenCalledWith(req.query);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 200,
      message: "Liste des membres récupérée avec succès.",
      data: page,
    });
  });

  it("propage le rejet du service de liste", async () => {
    // Arrange
    const error = new Error("boom");
    jest.spyOn(services, "listMembers").mockRejectedValue(error);

    // Act
    const promise = controllers.listMembers({ query: {} }, buildRes());

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 200 avec le détail d’un membre", async () => {
    // Arrange
    const member = { id: "member-1", name: "Grace Hopper" };
    const get = jest.spyOn(services, "getMemberById").mockResolvedValue(member);
    const req = { params: { id: "member-1" } };
    const res = buildRes();

    // Act
    await controllers.getMemberById(req, res);

    // Assert
    expect(get).toHaveBeenCalledWith("member-1");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 200,
      message: "Membre récupéré avec succès.",
      data: member,
    });
  });

  it("propage le rejet du service de détail", async () => {
    // Arrange
    const error = new Error("not found");
    jest.spyOn(services, "getMemberById").mockRejectedValue(error);

    // Act
    const promise = controllers.getMemberById(
      { params: { id: "member-1" } },
      buildRes(),
    );

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 201 avec le membre créé", async () => {
    // Arrange
    const member = { id: "member-1", name: "Grace Hopper" };
    const create = jest
      .spyOn(services, "createMember")
      .mockResolvedValue(member);
    const req = { body: { name: "Grace Hopper" } };
    const res = buildRes();

    // Act
    await controllers.createMember(req, res);

    // Assert
    expect(create).toHaveBeenCalledWith(req.body);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 201,
      message: "Membre créé avec succès.",
      data: member,
    });
  });

  it("propage le rejet du service de création", async () => {
    // Arrange
    const error = new Error("email déjà utilisé");
    jest.spyOn(services, "createMember").mockRejectedValue(error);

    // Act
    const promise = controllers.createMember({ body: {} }, buildRes());

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 200 avec le membre mis à jour", async () => {
    // Arrange
    const member = { id: "member-1", name: "Alan Turing" };
    const update = jest
      .spyOn(services, "updateMember")
      .mockResolvedValue(member);
    const req = {
      params: { id: "member-1" },
      body: { name: "Alan Turing" },
    };
    const res = buildRes();

    // Act
    await controllers.updateMember(req, res);

    // Assert
    expect(update).toHaveBeenCalledWith("member-1", req.body);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 200,
      message: "Membre mis à jour avec succès.",
      data: member,
    });
  });

  it("propage le rejet du service de mise à jour", async () => {
    // Arrange
    const error = new Error("not found");
    jest.spyOn(services, "updateMember").mockRejectedValue(error);

    // Act
    const promise = controllers.updateMember(
      { params: { id: "member-1" }, body: {} },
      buildRes(),
    );

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 200 avec le statut du membre mis à jour", async () => {
    // Arrange
    const member = { id: "member-1", status: MEMBER_STATUS.SUSPENDED };
    const updateStatus = jest
      .spyOn(services, "updateMemberStatus")
      .mockResolvedValue(member);
    const req = {
      params: { id: "member-1" },
      body: { status: MEMBER_STATUS.SUSPENDED },
    };
    const res = buildRes();

    // Act
    await controllers.updateMemberStatus(req, res);

    // Assert
    expect(updateStatus).toHaveBeenCalledWith("member-1", req.body);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 200,
      message: "Statut du membre mis à jour avec succès.",
      data: member,
    });
  });

  it("propage le rejet du service de changement de statut", async () => {
    // Arrange
    const error = new Error("not found");
    jest.spyOn(services, "updateMemberStatus").mockRejectedValue(error);

    // Act
    const promise = controllers.updateMemberStatus(
      { params: { id: "member-1" }, body: { status: MEMBER_STATUS.SUSPENDED } },
      buildRes(),
    );

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 204 sans corps après suppression", async () => {
    // Arrange
    const remove = jest
      .spyOn(services, "deleteMember")
      .mockResolvedValue(undefined);
    const req = { params: { id: "member-1" } };
    const res = buildRes();

    // Act
    await controllers.deleteMember(req, res);

    // Assert
    expect(remove).toHaveBeenCalledWith("member-1");
    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.end).toHaveBeenCalledWith();
    expect(res.json).not.toHaveBeenCalled();
  });

  it("propage le rejet du service de suppression", async () => {
    // Arrange
    const error = new Error("membre avec prêts");
    jest.spyOn(services, "deleteMember").mockRejectedValue(error);

    // Act
    const promise = controllers.deleteMember(
      { params: { id: "member-1" } },
      buildRes(),
    );

    // Assert
    await expect(promise).rejects.toBe(error);
  });
});
