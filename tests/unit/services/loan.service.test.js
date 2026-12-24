const services = require("../../../src/services");
const helpers = require("../../../src/helpers");
const repositories = require("../../../src/repositories");
const errors = require("../../../src/errors");
const { LOAN_STATUS } = require("../../../src/constants");
const views = require("../../../src/views");

describe("services/loan.service", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("délègue la liste des prêts au helper", async () => {
    // Arrange
    const filters = { page: 2, limit: 10, status: LOAN_STATUS.OVERDUE };
    const page = { items: [], meta: { page: 2, limit: 10 } };
    const list = jest.spyOn(helpers, "listLoans").mockResolvedValue(page);

    // Act
    const result = await services.listLoans(filters);

    // Assert
    expect(list).toHaveBeenCalledWith(filters);
    expect(result).toBe(page);
  });

  it("délègue l'historique des prêts d'un membre au helper", async () => {
    // Arrange
    const filters = { page: 1, limit: 20, status: LOAN_STATUS.RETURNED };
    const page = { items: [], meta: { page: 1, limit: 20 } };
    const list = jest.spyOn(helpers, "listMemberLoans").mockResolvedValue(page);

    // Act
    const result = await services.listMemberLoans("member-1", filters);

    // Assert
    expect(list).toHaveBeenCalledWith("member-1", filters);
    expect(result).toBe(page);
  });

  it("délègue le détail d'un prêt au helper", async () => {
    // Arrange
    const loan = { id: "loan-1", status: LOAN_STATUS.ACTIVE };
    const get = jest.spyOn(helpers, "getLoanById").mockResolvedValue(loan);

    // Act
    const result = await services.getLoan("loan-1");

    // Assert
    expect(get).toHaveBeenCalledWith("loan-1");
    expect(result).toBe(loan);
  });

  it("orchestre la préparation puis la création d'un prêt", async () => {
    // Arrange
    const data = { bookId: "book-1", memberId: "member-1" };
    const payload = {
      ...data,
      status: LOAN_STATUS.ACTIVE,
      borrowedAt: new Date("2026-12-24T10:00:00.000Z"),
      dueAt: new Date("2027-01-07T10:00:00.000Z"),
      fineAmount: 0,
    };
    const loan = { id: "loan-1", ...payload };
    const prepare = jest
      .spyOn(helpers, "prepareLoanCreation")
      .mockResolvedValue(payload);
    const create = jest
      .spyOn(repositories, "createLoan")
      .mockResolvedValue(loan);

    // Act
    const result = await services.createLoan(data);

    // Assert
    expect(prepare).toHaveBeenCalledWith(data);
    expect(create).toHaveBeenCalledWith(payload, views.LOAN_VIEW);
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      create.mock.invocationCallOrder[0],
    );
    expect(result).toBe(loan);
  });

  it("propage l'erreur de préparation sans créer le prêt", async () => {
    // Arrange
    const error = new Error("livre indisponible");
    jest.spyOn(helpers, "prepareLoanCreation").mockRejectedValue(error);
    const create = jest.spyOn(repositories, "createLoan");

    // Act
    const promise = services.createLoan({
      bookId: "book-1",
      memberId: "member-1",
    });

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(create).not.toHaveBeenCalled();
  });

  it("lève BOOK_UNAVAILABLE si la transaction n'a pas pu réserver le stock", async () => {
    // Arrange
    const payload = { bookId: "book-1", memberId: "member-1" };
    jest.spyOn(helpers, "prepareLoanCreation").mockResolvedValue(payload);
    const create = jest
      .spyOn(repositories, "createLoan")
      .mockResolvedValue(null);

    // Act & Assert
    await expect(services.createLoan(payload)).rejects.toMatchObject({
      statusCode: 409,
      errorCode: errors.ERROR_CODES.BOOK_UNAVAILABLE,
    });
    expect(create).toHaveBeenCalledWith(payload, views.LOAN_VIEW);
  });

  it("orchestre la préparation puis l'enregistrement du retour d'un prêt", async () => {
    // Arrange
    const payload = {
      status: LOAN_STATUS.RETURNED,
      returnedAt: new Date("2026-12-24T12:00:00.000Z"),
      fineAmount: 0,
    };
    const loan = { id: "loan-1", ...payload };
    const prepare = jest
      .spyOn(helpers, "prepareLoanReturn")
      .mockResolvedValue(payload);
    const update = jest
      .spyOn(repositories, "updateLoanReturn")
      .mockResolvedValue(loan);

    // Act
    const result = await services.returnLoan("loan-1");

    // Assert
    expect(prepare).toHaveBeenCalledWith("loan-1");
    expect(update).toHaveBeenCalledWith("loan-1", payload, views.LOAN_VIEW);
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(
      update.mock.invocationCallOrder[0],
    );
    expect(result).toBe(loan);
  });

  it("propage l'erreur de préparation sans enregistrer le retour", async () => {
    // Arrange
    const error = new Error("prêt déjà retourné");
    jest.spyOn(helpers, "prepareLoanReturn").mockRejectedValue(error);
    const update = jest.spyOn(repositories, "updateLoanReturn");

    // Act
    const promise = services.returnLoan("loan-1");

    // Assert
    await expect(promise).rejects.toBe(error);
    expect(update).not.toHaveBeenCalled();
  });

  it("lève LOAN_ALREADY_RETURNED si la transaction n'a pas pu enregistrer le retour", async () => {
    // Arrange
    const payload = {
      status: LOAN_STATUS.RETURNED,
      returnedAt: new Date("2026-12-24T12:00:00.000Z"),
      fineAmount: 0,
    };
    jest.spyOn(helpers, "prepareLoanReturn").mockResolvedValue(payload);
    jest.spyOn(repositories, "updateLoanReturn").mockResolvedValue(null);

    // Act & Assert
    await expect(services.returnLoan("loan-1")).rejects.toMatchObject({
      statusCode: 409,
      errorCode: errors.ERROR_CODES.LOAN_ALREADY_RETURNED,
    });
  });

  it("délègue la bascule des prêts échus au repository avec la date fournie", async () => {
    // Arrange
    const now = new Date("2026-12-24T12:00:00.000Z");
    const mark = jest
      .spyOn(repositories, "markOverdueLoans")
      .mockResolvedValue(2);

    // Act
    const result = await services.markOverdueLoans(now);

    // Assert
    expect(mark).toHaveBeenCalledWith(now);
    expect(result).toBe(2);
  });

  it("laisse le repository calculer la date courante par défaut", async () => {
    // Arrange
    const mark = jest
      .spyOn(repositories, "markOverdueLoans")
      .mockResolvedValue(0);

    // Act
    await services.markOverdueLoans();

    // Assert
    expect(mark).toHaveBeenCalledWith(undefined);
  });
});
