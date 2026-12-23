const errors = require("../errors");

/** Lève une erreur si le membre est introuvable. */
exports.ensureMemberExists = (member) => {
  if (!member) {
    throw errors.memberNotFoundError();
  }
};
