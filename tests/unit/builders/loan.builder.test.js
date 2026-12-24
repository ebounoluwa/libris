const { LOAN_STATUS } = require("../../../src/constants");
const builders = require("../../../src/builders");

describe("builders/loan.builder", () => {
  it("assemble le payload de création avec le statut ACTIVE et une amende nulle", () => {
    // Arrange
    const borrowedAt = new Date("2026-12-24T10:00:00.000Z");
    const dueAt = new Date("2027-01-07T10:00:00.000Z");
    const input = {
      bookId: "book-id",
      memberId: "member-id",
      borrowedAt,
      dueAt,
      status: LOAN_STATUS.RETURNED,
      fineAmount: 5,
      extra: "ignoré",
    };

    // Act
    const payload = builders.buildLoanCreatePayload(input);

    // Assert
    expect(payload).toEqual({
      bookId: "book-id",
      memberId: "member-id",
      status: LOAN_STATUS.ACTIVE,
      borrowedAt,
      dueAt,
      fineAmount: 0,
    });
    expect(payload).not.toHaveProperty("extra");
  });

  it("assemble le payload de retour avec le statut RETURNED", () => {
    // Arrange
    const returnedAt = new Date("2026-12-31T10:00:00.000Z");
    const input = {
      returnedAt,
      fineAmount: 1.5,
      status: LOAN_STATUS.ACTIVE,
      extra: "ignoré",
    };

    // Act
    const payload = builders.buildLoanReturnPayload(input);

    // Assert
    expect(payload).toEqual({
      status: LOAN_STATUS.RETURNED,
      returnedAt,
      fineAmount: 1.5,
    });
    expect(payload).not.toHaveProperty("extra");
  });
});
