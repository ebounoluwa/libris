const { LOAN_STATUS } = require("./loanStatus.constant");

/** Message Joi du statut d'un prêt. */
exports.LOAN_STATUS_ONLY_MESSAGE = `Le statut doit être ${LOAN_STATUS.ACTIVE}, ${LOAN_STATUS.RETURNED} ou ${LOAN_STATUS.OVERDUE}.`;
