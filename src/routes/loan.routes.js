const express = require("express");

const middlewares = require("../middlewares");
const validators = require("../validators");
const controllers = require("../controllers");

const router = express.Router();

// Toutes les routes Loans exigent un personnel authentifié avec une session active.
router.use(middlewares.staffAccess);

/** Déclare GET /loans pour la liste paginée et filtrée des prêts. */
router.get(
  "/",
  middlewares.validate(validators.loanListQuerySchema, "query"),
  controllers.listLoans,
);

/** Déclare GET /loans/:id pour le détail d'un prêt. */
router.get(
  "/:id",
  middlewares.validate(validators.loanIdSchema, "params"),
  controllers.getLoan,
);

/** Déclare POST /loans pour emprunter un livre. */
router.post(
  "/",
  middlewares.validate(validators.loanCreateSchema),
  controllers.createLoan,
);

/** Déclare POST /loans/:id/return pour enregistrer le retour d'un prêt. */
router.post(
  "/:id/return",
  middlewares.validate(validators.loanIdSchema, "params"),
  controllers.returnLoan,
);

module.exports = router;
