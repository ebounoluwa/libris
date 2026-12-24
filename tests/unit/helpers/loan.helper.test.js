const config = require("../../../src/config");
const helpers = require("../../../src/helpers");
const repositories = require("../../../src/repositories");
const views = require("../../../src/views");
const errors = require("../../../src/errors");
const utils = require("../../../src/utils");
const { LOAN_STATUS, MEMBER_STATUS } = require("../../../src/constants");

describe("helpers/loan.helper", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe("listLoans", () => {
    it("retourne une page par défaut triée par date d'emprunt décroissante", async () => {
      // Arrange
      const items = [{ id: "loan-1" }];
      const find = jest
        .spyOn(repositories, "findLoans")
        .mockResolvedValue(items);
      const count = jest
        .spyOn(repositories, "countLoans")
        .mockResolvedValue(21);

      // Act
      const result = await helpers.listLoans();

      // Assert
      expect(find).toHaveBeenCalledWith(
        {
          where: {},
          orderBy: { borrowedAt: "desc" },
          skip: 0,
          take: 20,
        },
        views.LOAN_VIEW,
      );
      expect(count).toHaveBeenCalledWith({});
      expect(result).toEqual({
        items,
        meta: { page: 1, limit: 20, total: 21, totalPages: 2 },
      });
    });

    it("applique les filtres et la pagination", async () => {
      // Arrange
      const find = jest.spyOn(repositories, "findLoans").mockResolvedValue([]);
      const count = jest.spyOn(repositories, "countLoans").mockResolvedValue(0);

      // Act
      await helpers.listLoans({
        page: 2,
        limit: 10,
        status: LOAN_STATUS.OVERDUE,
        memberId: "member-1",
        bookId: "book-1",
      });

      // Assert
      const where = {
        status: LOAN_STATUS.OVERDUE,
        memberId: "member-1",
        bookId: "book-1",
      };
      expect(find).toHaveBeenCalledWith(
        {
          where,
          orderBy: { borrowedAt: "desc" },
          skip: 10,
          take: 10,
        },
        views.LOAN_VIEW,
      );
      expect(count).toHaveBeenCalledWith(where);
    });
  });

  describe("listMemberLoans", () => {
    it("vérifie l'existence du membre puis impose son identifiant dans le filtre", async () => {
      // Arrange
      const member = { id: "member-1", name: "Grace Hopper" };
      const findMember = jest
        .spyOn(repositories, "findMemberById")
        .mockResolvedValue(member);
      const findLoans = jest
        .spyOn(repositories, "findLoans")
        .mockResolvedValue([]);
      const countLoans = jest
        .spyOn(repositories, "countLoans")
        .mockResolvedValue(0);

      // Act
      const result = await helpers.listMemberLoans("member-1", {
        page: 2,
        limit: 5,
        status: LOAN_STATUS.RETURNED,
      });

      // Assert
      expect(findMember).toHaveBeenCalledWith(
        "member-1",
        views.MEMBER_SUMMARY_VIEW,
      );
      expect(findLoans).toHaveBeenCalledWith(
        {
          where: {
            status: LOAN_STATUS.RETURNED,
            memberId: "member-1",
          },
          orderBy: { borrowedAt: "desc" },
          skip: 5,
          take: 5,
        },
        views.LOAN_VIEW,
      );
      expect(countLoans).toHaveBeenCalledWith({
        status: LOAN_STATUS.RETURNED,
        memberId: "member-1",
      });
      expect(result.meta).toEqual({
        page: 2,
        limit: 5,
        total: 0,
        totalPages: 0,
      });
    });

    it("lève MEMBER_NOT_FOUND si le membre est absent", async () => {
      // Arrange
      jest.spyOn(repositories, "findMemberById").mockResolvedValue(null);
      const findLoans = jest.spyOn(repositories, "findLoans");

      // Act & Assert
      await expect(helpers.listMemberLoans("inconnu")).rejects.toMatchObject({
        statusCode: 404,
        errorCode: errors.ERROR_CODES.MEMBER_NOT_FOUND,
      });
      expect(findLoans).not.toHaveBeenCalled();
    });
  });

  describe("getLoanById", () => {
    it("retourne le prêt trouvé avec LOAN_VIEW", async () => {
      // Arrange
      const loan = { id: "loan-1" };
      const find = jest
        .spyOn(repositories, "findLoanById")
        .mockResolvedValue(loan);

      // Act
      const result = await helpers.getLoanById("loan-1");

      // Assert
      expect(find).toHaveBeenCalledWith("loan-1", views.LOAN_VIEW);
      expect(result).toBe(loan);
    });

    it("lève LOAN_NOT_FOUND si le prêt est absent", async () => {
      // Arrange
      jest.spyOn(repositories, "findLoanById").mockResolvedValue(null);

      // Act & Assert
      await expect(helpers.getLoanById("inconnu")).rejects.toMatchObject({
        statusCode: 404,
        errorCode: errors.ERROR_CODES.LOAN_NOT_FOUND,
      });
    });
  });

  describe("calculateLoanDueDate", () => {
    it("calcule l'échéance à partir de la date d'emprunt sans la muter", () => {
      // Arrange
      const borrowedAt = new Date("2026-12-17T12:00:00.000Z");

      // Act
      const result = helpers.calculateLoanDueDate(borrowedAt, 7);

      // Assert
      expect(result.toISOString()).toBe("2026-12-24T12:00:00.000Z");
      expect(result).not.toBe(borrowedAt);
      expect(borrowedAt.toISOString()).toBe("2026-12-17T12:00:00.000Z");
    });

    it("utilise la durée configurée par défaut", () => {
      // Arrange
      const borrowedAt = new Date("2026-12-17T12:00:00.000Z");

      // Act
      const result = helpers.calculateLoanDueDate(borrowedAt);

      // Assert
      expect(result).toEqual(
        utils.addDays(borrowedAt, config.loans.durationDays),
      );
    });
  });

  describe("calculateLoanFine", () => {
    const dueAt = new Date("2026-12-17T12:00:00.000Z");

    it("retourne 0 avant ou à l'échéance", () => {
      // Act & Assert
      expect(
        helpers.calculateLoanFine(
          dueAt,
          new Date("2026-12-17T11:00:00.000Z"),
          0.5,
        ),
      ).toBe(0);
      expect(helpers.calculateLoanFine(dueAt, dueAt, 0.5)).toBe(0);
    });

    it("facture chaque jour de retard entamé", () => {
      // Act & Assert
      expect(
        helpers.calculateLoanFine(
          dueAt,
          new Date("2026-12-17T12:00:01.000Z"),
          0.5,
        ),
      ).toBe(0.5);
      expect(
        helpers.calculateLoanFine(
          dueAt,
          new Date("2026-12-18T12:00:00.000Z"),
          0.5,
        ),
      ).toBe(0.5);
      expect(
        helpers.calculateLoanFine(
          dueAt,
          new Date("2026-12-18T12:00:01.000Z"),
          0.5,
        ),
      ).toBe(1);
    });

    it("arrondit l'amende au centime", () => {
      // Act
      const result = helpers.calculateLoanFine(
        dueAt,
        new Date("2026-12-20T12:00:00.000Z"),
        0.1,
      );

      // Assert
      expect(result).toBe(0.3);
    });
  });

  describe("prepareLoanCreation", () => {
    const bookId = "book-1";
    const memberId = "member-1";
    const fixedNow = new Date("2026-12-24T10:00:00.000Z");

    const arrangeEligibleLoan = ({
      memberStatus = MEMBER_STATUS.ACTIVE,
      copiesAvailable = 2,
      hasActiveLoan = false,
      activeLoanCount = 0,
    } = {}) => {
      const findMember = jest
        .spyOn(repositories, "findMemberById")
        .mockResolvedValue({ id: memberId, status: memberStatus });
      const findBook = jest
        .spyOn(repositories, "findBookById")
        .mockResolvedValue({ id: bookId, copiesAvailable });
      const hasActive = jest
        .spyOn(repositories, "hasActiveLoanForBookAndMember")
        .mockResolvedValue(hasActiveLoan);
      const countActive = jest
        .spyOn(repositories, "countActiveLoansByMember")
        .mockResolvedValue(activeLoanCount);

      return { findMember, findBook, hasActive, countActive };
    };

    it("prépare le payload après les vérifications dans l'ordre attendu", async () => {
      // Arrange
      jest.useFakeTimers().setSystemTime(fixedNow);
      const spies = arrangeEligibleLoan();

      // Act
      const payload = await helpers.prepareLoanCreation({
        bookId,
        memberId,
      });

      // Assert
      expect(spies.findMember).toHaveBeenCalledWith(
        memberId,
        views.MEMBER_VIEW,
      );
      expect(spies.findBook).toHaveBeenCalledWith(bookId, views.BOOK_VIEW);
      expect(spies.hasActive).toHaveBeenCalledWith(bookId, memberId);
      expect(spies.countActive).toHaveBeenCalledWith(memberId);
      expect(payload).toEqual({
        bookId,
        memberId,
        status: LOAN_STATUS.ACTIVE,
        borrowedAt: fixedNow,
        dueAt: utils.addDays(fixedNow, config.loans.durationDays),
        fineAmount: 0,
      });
    });

    it("lève MEMBER_NOT_FOUND avant de chercher le livre", async () => {
      // Arrange
      jest.spyOn(repositories, "findMemberById").mockResolvedValue(null);
      const findBook = jest.spyOn(repositories, "findBookById");

      // Act & Assert
      await expect(
        helpers.prepareLoanCreation({ bookId, memberId }),
      ).rejects.toMatchObject({
        statusCode: 404,
        errorCode: errors.ERROR_CODES.MEMBER_NOT_FOUND,
      });
      expect(findBook).not.toHaveBeenCalled();
    });

    it("lève MEMBER_SUSPENDED avant de chercher le livre", async () => {
      // Arrange
      arrangeEligibleLoan({ memberStatus: MEMBER_STATUS.SUSPENDED });
      const findBook = repositories.findBookById;

      // Act & Assert
      await expect(
        helpers.prepareLoanCreation({ bookId, memberId }),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: errors.ERROR_CODES.MEMBER_SUSPENDED,
      });
      expect(findBook).not.toHaveBeenCalled();
    });

    it("lève BOOK_NOT_FOUND avant de vérifier un doublon", async () => {
      // Arrange
      jest.spyOn(repositories, "findMemberById").mockResolvedValue({
        id: memberId,
        status: MEMBER_STATUS.ACTIVE,
      });
      jest.spyOn(repositories, "findBookById").mockResolvedValue(null);
      const hasActive = jest.spyOn(
        repositories,
        "hasActiveLoanForBookAndMember",
      );

      // Act & Assert
      await expect(
        helpers.prepareLoanCreation({ bookId, memberId }),
      ).rejects.toMatchObject({
        statusCode: 404,
        errorCode: errors.ERROR_CODES.BOOK_NOT_FOUND,
      });
      expect(hasActive).not.toHaveBeenCalled();
    });

    it("lève LOAN_ALREADY_ACTIVE avant de vérifier le quota et la disponibilité", async () => {
      // Arrange
      arrangeEligibleLoan({
        hasActiveLoan: true,
        copiesAvailable: 0,
      });
      const countActive = jest.spyOn(repositories, "countActiveLoansByMember");

      // Act & Assert
      await expect(
        helpers.prepareLoanCreation({ bookId, memberId }),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: errors.ERROR_CODES.LOAN_ALREADY_ACTIVE,
      });
      expect(countActive).not.toHaveBeenCalled();
    });

    it("lève LOAN_QUOTA_EXCEEDED avant de vérifier la disponibilité", async () => {
      // Arrange
      arrangeEligibleLoan({
        activeLoanCount: config.loans.maxActivePerMember,
        copiesAvailable: 0,
      });

      // Act & Assert
      await expect(
        helpers.prepareLoanCreation({ bookId, memberId }),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: errors.ERROR_CODES.LOAN_QUOTA_EXCEEDED,
      });
    });

    it("lève BOOK_UNAVAILABLE si aucun exemplaire n'est disponible", async () => {
      // Arrange
      arrangeEligibleLoan({ copiesAvailable: 0 });

      // Act & Assert
      await expect(
        helpers.prepareLoanCreation({ bookId, memberId }),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: errors.ERROR_CODES.BOOK_UNAVAILABLE,
      });
    });
  });

  describe("prepareLoanReturn", () => {
    const returnedAt = new Date("2026-12-24T12:00:00.000Z");

    it("prépare le retour d'un prêt non échu avec une amende nulle", async () => {
      // Arrange
      jest.useFakeTimers().setSystemTime(returnedAt);
      const loan = {
        id: "loan-1",
        status: LOAN_STATUS.ACTIVE,
        dueAt: new Date("2026-12-30T12:00:00.000Z"),
      };
      const find = jest
        .spyOn(repositories, "findLoanById")
        .mockResolvedValue(loan);

      // Act
      const payload = await helpers.prepareLoanReturn("loan-1");

      // Assert
      expect(find).toHaveBeenCalledWith("loan-1", views.LOAN_VIEW);
      expect(payload).toEqual({
        status: LOAN_STATUS.RETURNED,
        returnedAt,
        fineAmount: 0,
      });
    });

    it("calcule l'amende d'un prêt échu même s'il est encore ACTIVE", async () => {
      // Arrange
      jest.useFakeTimers().setSystemTime(returnedAt);
      const loan = {
        id: "loan-1",
        status: LOAN_STATUS.ACTIVE,
        dueAt: new Date("2026-12-23T11:00:00.000Z"),
      };
      jest.spyOn(repositories, "findLoanById").mockResolvedValue(loan);

      // Act
      const payload = await helpers.prepareLoanReturn("loan-1");

      // Assert
      expect(payload).toEqual({
        status: LOAN_STATUS.RETURNED,
        returnedAt,
        fineAmount: utils.roundMoney(config.loans.finePerDay * 2),
      });
    });

    it("lève LOAN_NOT_FOUND si le prêt est absent", async () => {
      // Arrange
      jest.spyOn(repositories, "findLoanById").mockResolvedValue(null);

      // Act & Assert
      await expect(helpers.prepareLoanReturn("inconnu")).rejects.toMatchObject({
        statusCode: 404,
        errorCode: errors.ERROR_CODES.LOAN_NOT_FOUND,
      });
    });

    it("lève LOAN_ALREADY_RETURNED si le prêt est déjà rendu", async () => {
      // Arrange
      jest.spyOn(repositories, "findLoanById").mockResolvedValue({
        id: "loan-1",
        status: LOAN_STATUS.RETURNED,
        dueAt: new Date("2026-12-30T12:00:00.000Z"),
      });

      // Act & Assert
      await expect(helpers.prepareLoanReturn("loan-1")).rejects.toMatchObject({
        statusCode: 409,
        errorCode: errors.ERROR_CODES.LOAN_ALREADY_RETURNED,
      });
    });
  });
});
