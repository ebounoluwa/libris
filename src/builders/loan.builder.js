const { LOAN_STATUS } = require("../constants");

/** Assemble le payload de création d'un prêt. */
exports.buildLoanCreatePayload = ({ bookId, memberId, borrowedAt, dueAt }) => ({
  bookId,
  memberId,
  status: LOAN_STATUS.ACTIVE,
  borrowedAt,
  dueAt,
  fineAmount: 0,
});

/** Assemble le payload de retour d'un prêt. */
exports.buildLoanReturnPayload = ({ returnedAt, fineAmount }) => ({
  status: LOAN_STATUS.RETURNED,
  returnedAt,
  fineAmount,
});
