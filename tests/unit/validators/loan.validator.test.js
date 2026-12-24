const { LOAN_STATUS } = require("../../../src/constants");
const {
  loanCreateSchema,
  loanListQuerySchema,
  loanHistoryQuerySchema,
  loanIdSchema,
} = require("../../../src/validators");

const validBookId = "550e8400-e29b-41d4-a716-446655440000";
const validMemberId = "550e8400-e29b-41d4-a716-446655440001";
const validLoanId = "550e8400-e29b-41d4-a716-446655440002";

describe("validators/loan.validator — création", () => {
  const validBody = { bookId: validBookId, memberId: validMemberId };

  it("accepte un corps valide", () => {
    // Act
    const { error, value } = loanCreateSchema.validate(validBody);

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual(validBody);
  });

  it.each(["bookId", "memberId"])("refuse un corps sans %s", (field) => {
    // Arrange
    const body = { ...validBody };
    delete body[field];

    // Act
    const { error } = loanCreateSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });

  it.each([
    ["bookId vide", { bookId: "" }],
    ["bookId non UUID", { bookId: "not-a-uuid" }],
    ["bookId UUID non v4", { bookId: "550e8400-e29b-11d4-a716-446655440000" }],
    ["bookId non textuel", { bookId: 123 }],
    ["memberId vide", { memberId: "   " }],
    ["memberId non UUID", { memberId: "not-a-uuid" }],
    [
      "memberId UUID non v4",
      { memberId: "550e8400-e29b-11d4-a716-446655440001" },
    ],
    ["memberId non textuel", { memberId: 123 }],
  ])("refuse %s", (_label, overrides) => {
    // Act
    const { error } = loanCreateSchema.validate({
      ...validBody,
      ...overrides,
    });

    // Assert
    expect(error).toBeDefined();
  });

  it("refuse un corps non-objet", () => {
    // Act
    const { error } = loanCreateSchema.validate(null);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/loan.validator — liste", () => {
  it("applique les valeurs par défaut page et limit", () => {
    // Act
    const { error, value } = loanListQuerySchema.validate({});

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ page: 1, limit: 20 });
  });

  it("convertit les paramètres de query et accepte les filtres", () => {
    // Act
    const { error, value } = loanListQuerySchema.validate({
      page: "2",
      limit: "50",
      status: LOAN_STATUS.OVERDUE,
      memberId: validMemberId,
      bookId: validBookId,
    });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({
      page: 2,
      limit: 50,
      status: LOAN_STATUS.OVERDUE,
      memberId: validMemberId,
      bookId: validBookId,
    });
  });

  it.each(Object.values(LOAN_STATUS))("accepte le statut %s", (status) => {
    // Act
    const { error, value } = loanListQuerySchema.validate({ status });

    // Assert
    expect(error).toBeUndefined();
    expect(value.status).toBe(status);
  });

  it.each([
    ["page à 0", { page: 0 }],
    ["page non entière", { page: 1.5 }],
    ["page non numérique", { page: "abc" }],
    ["limit à 0", { limit: 0 }],
    ["limit au-dessus de 100", { limit: 101 }],
    ["limit non entière", { limit: 2.5 }],
    ["status inconnu", { status: "LOST" }],
    ["status en minuscule", { status: "active" }],
    ["memberId non UUID", { memberId: "not-a-uuid" }],
    ["bookId non UUID", { bookId: "not-a-uuid" }],
  ])("refuse %s", (_label, query) => {
    // Act
    const { error } = loanListQuerySchema.validate(query);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/loan.validator — historique d'un membre", () => {
  it("applique les valeurs par défaut et accepte un statut", () => {
    // Act
    const { error, value } = loanHistoryQuerySchema.validate({
      page: "3",
      limit: "10",
      status: LOAN_STATUS.RETURNED,
    });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({
      page: 3,
      limit: 10,
      status: LOAN_STATUS.RETURNED,
    });
  });

  it.each([
    ["page invalide", { page: 0 }],
    ["limit invalide", { limit: 101 }],
    ["statut inconnu", { status: "LOST" }],
    ["memberId interdit dans la query", { memberId: validMemberId }],
    ["bookId interdit dans la query", { bookId: validBookId }],
  ])("refuse %s", (_label, query) => {
    // Act
    const { error } = loanHistoryQuerySchema.validate(query);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/loan.validator — identifiant", () => {
  it("accepte un UUID valide", () => {
    // Act
    const { error, value } = loanIdSchema.validate({ id: validLoanId });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ id: validLoanId });
  });

  it.each([
    ["absent", {}],
    ["vide", { id: "" }],
    ["non UUID", { id: "not-a-uuid" }],
    ["UUID non v4", { id: "550e8400-e29b-11d4-a716-446655440002" }],
    ["non textuel", { id: 123 }],
  ])("refuse un identifiant %s", (_label, params) => {
    // Act
    const { error } = loanIdSchema.validate(params);

    // Assert
    expect(error).toBeDefined();
  });
});
