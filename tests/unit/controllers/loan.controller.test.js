const controllers = require("../../../src/controllers");
const services = require("../../../src/services");
const { LOAN_STATUS } = require("../../../src/constants");
const { buildRes } = require("../../helpers/http.helper");

describe("controllers/loan.controller", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("répond 200 avec la liste paginée des prêts et les amendes formatées", async () => {
    // Arrange
    const page = {
      items: [
        { id: "loan-1", fineAmount: "1.5" },
        { id: "loan-2", fineAmount: 0 },
      ],
      meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
    };
    const list = jest.spyOn(services, "listLoans").mockResolvedValue(page);
    const req = { query: { page: "1", limit: "20" } };
    const res = buildRes();

    // Act
    await controllers.listLoans(req, res);

    // Assert
    expect(list).toHaveBeenCalledWith(req.query);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 200,
      message: "Liste des prêts récupérée avec succès.",
      data: {
        items: [
          { id: "loan-1", fineAmount: "1.50" },
          { id: "loan-2", fineAmount: "0.00" },
        ],
        meta: page.meta,
      },
    });
  });

  it("propage le rejet du service de liste", async () => {
    // Arrange
    const error = new Error("boom");
    jest.spyOn(services, "listLoans").mockRejectedValue(error);

    // Act
    const promise = controllers.listLoans({ query: {} }, buildRes());

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 200 avec l'historique des prêts d'un membre formaté", async () => {
    // Arrange
    const page = {
      items: [{ id: "loan-1", fineAmount: "2" }],
      meta: { page: 2, limit: 5, total: 6, totalPages: 2 },
    };
    const list = jest
      .spyOn(services, "listMemberLoans")
      .mockResolvedValue(page);
    const req = {
      params: { id: "member-1" },
      query: { page: "2", limit: "5", status: LOAN_STATUS.RETURNED },
    };
    const res = buildRes();

    // Act
    await controllers.listMemberLoans(req, res);

    // Assert
    expect(list).toHaveBeenCalledWith("member-1", req.query);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 200,
      message: "Historique des prêts du membre récupéré avec succès.",
      data: {
        items: [{ id: "loan-1", fineAmount: "2.00" }],
        meta: page.meta,
      },
    });
  });

  it("propage le rejet du service d'historique membre", async () => {
    // Arrange
    const error = new Error("member not found");
    jest.spyOn(services, "listMemberLoans").mockRejectedValue(error);

    // Act
    const promise = controllers.listMemberLoans(
      { params: { id: "member-1" }, query: {} },
      buildRes(),
    );

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 200 avec le détail d'un prêt formaté", async () => {
    // Arrange
    const loan = {
      id: "loan-1",
      fineAmount: 3,
      book: { id: "book-1" },
      member: { id: "member-1" },
    };
    const get = jest.spyOn(services, "getLoan").mockResolvedValue(loan);
    const req = { params: { id: "loan-1" } };
    const res = buildRes();

    // Act
    await controllers.getLoan(req, res);

    // Assert
    expect(get).toHaveBeenCalledWith("loan-1");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 200,
      message: "Prêt récupéré avec succès.",
      data: { ...loan, fineAmount: "3.00" },
    });
  });

  it("propage le rejet du service de détail", async () => {
    // Arrange
    const error = new Error("not found");
    jest.spyOn(services, "getLoan").mockRejectedValue(error);

    // Act
    const promise = controllers.getLoan(
      { params: { id: "loan-1" } },
      buildRes(),
    );

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 201 avec le prêt créé formaté", async () => {
    // Arrange
    const loan = { id: "loan-1", status: LOAN_STATUS.ACTIVE, fineAmount: 0 };
    const create = jest.spyOn(services, "createLoan").mockResolvedValue(loan);
    const req = { body: { bookId: "book-1", memberId: "member-1" } };
    const res = buildRes();

    // Act
    await controllers.createLoan(req, res);

    // Assert
    expect(create).toHaveBeenCalledWith(req.body);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 201,
      message: "Prêt créé avec succès.",
      data: { ...loan, fineAmount: "0.00" },
    });
  });

  it("propage le rejet du service de création", async () => {
    // Arrange
    const error = new Error("book unavailable");
    jest.spyOn(services, "createLoan").mockRejectedValue(error);

    // Act
    const promise = controllers.createLoan({ body: {} }, buildRes());

    // Assert
    await expect(promise).rejects.toBe(error);
  });

  it("répond 200 avec le retour enregistré et l'amende formatée", async () => {
    // Arrange
    const loan = {
      id: "loan-1",
      status: LOAN_STATUS.RETURNED,
      fineAmount: "1.5",
    };
    const returnLoan = jest
      .spyOn(services, "returnLoan")
      .mockResolvedValue(loan);
    const req = { params: { id: "loan-1" } };
    const res = buildRes();

    // Act
    await controllers.returnLoan(req, res);

    // Assert
    expect(returnLoan).toHaveBeenCalledWith("loan-1");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      statusCode: 200,
      message: "Retour du prêt enregistré avec succès.",
      data: { ...loan, fineAmount: "1.50" },
    });
  });

  it("propage le rejet du service de retour", async () => {
    // Arrange
    const error = new Error("already returned");
    jest.spyOn(services, "returnLoan").mockRejectedValue(error);

    // Act
    const promise = controllers.returnLoan(
      { params: { id: "loan-1" } },
      buildRes(),
    );

    // Assert
    await expect(promise).rejects.toBe(error);
  });
});
