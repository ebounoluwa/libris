const services = require("../../../src/services");
const helpers = require("../../../src/helpers");
const repositories = require("../../../src/repositories");
const { MEMBER_STATUS } = require("../../../src/constants");
const views = require("../../../src/views");

describe("services/member.service", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("délègue la liste des membres au helper", async () => {
    // Arrange
    const filters = { page: 2, limit: 10 };
    const page = { items: [], meta: { page: 2, limit: 10 } };
    const list = jest.spyOn(helpers, "listMembers").mockResolvedValue(page);

    // Act
    const result = await services.listMembers(filters);

    // Assert
    expect(list).toHaveBeenCalledWith(filters);
    expect(result).toBe(page);
  });

  it("délègue le détail d’un membre au helper", async () => {
    // Arrange
    const member = { id: "member-1", name: "Grace Hopper" };
    const get = jest.spyOn(helpers, "getMemberById").mockResolvedValue(member);

    // Act
    const result = await services.getMemberById("member-1");

    // Assert
    expect(get).toHaveBeenCalledWith("member-1");
    expect(result).toBe(member);
  });

  it("orchestre la préparation puis la création d’un membre", async () => {
    // Arrange
    const data = {
      name: "Grace Hopper",
      email: "grace@example.com",
      phone: "+33123456789",
    };
    const payload = { ...data, status: MEMBER_STATUS.ACTIVE };
    const member = { id: "member-1", ...payload };
    const prepare = jest
      .spyOn(helpers, "prepareMemberCreation")
      .mockResolvedValue(payload);
    const create = jest
      .spyOn(repositories, "createMember")
      .mockResolvedValue(member);

    // Act
    const result = await services.createMember(data);

    // Assert
    expect(prepare).toHaveBeenCalledWith(data);
    expect(create).toHaveBeenCalledWith(payload, views.MEMBER_VIEW);
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      create.mock.invocationCallOrder[0],
    );
    expect(result).toBe(member);
  });

  it("propage l’erreur de préparation sans créer le membre", async () => {
    // Arrange
    const error = new Error("email déjà utilisé");
    jest.spyOn(helpers, "prepareMemberCreation").mockRejectedValue(error);
    const create = jest.spyOn(repositories, "createMember");

    // Act
    const promise = services.createMember({});

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(create).not.toHaveBeenCalled();
  });

  it("orchestre la préparation puis la mise à jour d’un membre", async () => {
    // Arrange
    const data = { name: "Alan Turing" };
    const payload = {
      name: "Alan Turing",
      email: undefined,
      phone: undefined,
    };
    const member = { id: "member-1", name: "Alan Turing" };
    const prepare = jest
      .spyOn(helpers, "prepareMemberUpdate")
      .mockResolvedValue(payload);
    const update = jest
      .spyOn(repositories, "updateMember")
      .mockResolvedValue(member);

    // Act
    const result = await services.updateMember("member-1", data);

    // Assert
    expect(prepare).toHaveBeenCalledWith("member-1", data);
    expect(update).toHaveBeenCalledWith("member-1", payload, views.MEMBER_VIEW);
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      update.mock.invocationCallOrder[0],
    );
    expect(result).toBe(member);
  });

  it("propage l’erreur de préparation sans mettre à jour le membre", async () => {
    // Arrange
    const error = new Error("membre introuvable");
    jest.spyOn(helpers, "prepareMemberUpdate").mockRejectedValue(error);
    const update = jest.spyOn(repositories, "updateMember");

    // Act
    const promise = services.updateMember("member-1", { name: "X" });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(update).not.toHaveBeenCalled();
  });

  it("orchestre la préparation puis le changement de statut d’un membre", async () => {
    // Arrange
    const data = { status: MEMBER_STATUS.SUSPENDED };
    const payload = { status: MEMBER_STATUS.SUSPENDED };
    const member = { id: "member-1", status: MEMBER_STATUS.SUSPENDED };
    const prepare = jest
      .spyOn(helpers, "prepareMemberStatusUpdate")
      .mockResolvedValue(payload);
    const update = jest
      .spyOn(repositories, "updateMember")
      .mockResolvedValue(member);

    // Act
    const result = await services.updateMemberStatus("member-1", data);

    // Assert
    expect(prepare).toHaveBeenCalledWith("member-1", data);
    expect(update).toHaveBeenCalledWith("member-1", payload, views.MEMBER_VIEW);
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      update.mock.invocationCallOrder[0],
    );
    expect(result).toBe(member);
  });

  it("propage l’erreur de préparation sans changer le statut", async () => {
    // Arrange
    const error = new Error("membre introuvable");
    jest.spyOn(helpers, "prepareMemberStatusUpdate").mockRejectedValue(error);
    const update = jest.spyOn(repositories, "updateMember");

    // Act
    const promise = services.updateMemberStatus("member-1", {
      status: MEMBER_STATUS.SUSPENDED,
    });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(update).not.toHaveBeenCalled();
  });

  it("orchestre la vérification puis la suppression d’un membre", async () => {
    // Arrange
    const prepare = jest
      .spyOn(helpers, "prepareMemberDeletion")
      .mockResolvedValue(undefined);
    const remove = jest
      .spyOn(repositories, "deleteMember")
      .mockResolvedValue({ id: "member-1" });

    // Act
    await services.deleteMember("member-1");

    // Assert
    expect(prepare).toHaveBeenCalledWith("member-1");
    expect(remove).toHaveBeenCalledWith("member-1");
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      remove.mock.invocationCallOrder[0],
    );
  });

  it("propage l’erreur de vérification sans supprimer le membre", async () => {
    // Arrange
    const error = new Error("membre avec prêts");
    jest.spyOn(helpers, "prepareMemberDeletion").mockRejectedValue(error);
    const remove = jest.spyOn(repositories, "deleteMember");

    // Act
    const promise = services.deleteMember("member-1");

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(remove).not.toHaveBeenCalled();
  });
});
