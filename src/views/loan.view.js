const { BOOK_SUMMARY_VIEW } = require("./book.view");
const { MEMBER_SUMMARY_VIEW } = require("./member.view");

/** Projection complète d'un prêt (champs renvoyés dans les réponses). */
exports.LOAN_VIEW = {
  id: true,
  bookId: true,
  memberId: true,
  status: true,
  borrowedAt: true,
  dueAt: true,
  returnedAt: true,
  fineAmount: true,
  book: { select: BOOK_SUMMARY_VIEW },
  member: { select: MEMBER_SUMMARY_VIEW },
  createdAt: true,
  updatedAt: true,
};
