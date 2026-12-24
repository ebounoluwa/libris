const { LOAN_STATUS } = require("../../src/constants");

const LOAN_DURATION_MS = 14 * 24 * 60 * 60 * 1000;

const buildLoanPayload = (overrides = {}) => {
  const borrowedAt = overrides.borrowedAt ?? new Date();

  return {
    bookId: "00000000-0000-4000-8000-000000000000",
    memberId: "00000000-0000-4000-8000-000000000001",
    status: LOAN_STATUS.ACTIVE,
    borrowedAt,
    dueAt: new Date(borrowedAt.getTime() + LOAN_DURATION_MS),
    fineAmount: 0,
    ...overrides,
  };
};

module.exports = { buildLoanPayload };
