const express = require("express");

const middlewares = require("../middlewares");
const validators = require("../validators");
const controllers = require("../controllers");

const router = express.Router();

// Toutes les routes Members exigent un personnel authentifié avec une session active.
router.use(middlewares.staffAccess);

/** Déclare GET /members pour la liste paginée des membres. */
router.get(
  "/",
  middlewares.validate(validators.memberListQuerySchema, "query"),
  controllers.listMembers,
);

/** Déclare GET /members/:id/loans pour l'historique des prêts d'un membre. */
router.get(
  "/:id/loans",
  middlewares.validate(validators.memberIdSchema, "params"),
  middlewares.validate(validators.loanHistoryQuerySchema, "query"),
  controllers.listMemberLoans,
);

/** Déclare GET /members/:id pour le détail d'un membre. */
router.get(
  "/:id",
  middlewares.validate(validators.memberIdSchema, "params"),
  controllers.getMemberById,
);

/** Déclare POST /members pour la création d'un membre. */
router.post(
  "/",
  middlewares.validate(validators.memberCreateSchema),
  controllers.createMember,
);

/** Déclare PATCH /members/:id pour la mise à jour partielle d'un membre. */
router.patch(
  "/:id",
  middlewares.validate(validators.memberIdSchema, "params"),
  middlewares.validate(validators.memberUpdateSchema),
  controllers.updateMember,
);

/** Déclare PATCH /members/:id/status pour suspendre ou réactiver un membre. */
router.patch(
  "/:id/status",
  middlewares.validate(validators.memberIdSchema, "params"),
  middlewares.validate(validators.memberStatusSchema),
  controllers.updateMemberStatus,
);

/** Déclare DELETE /members/:id pour la suppression d'un membre. */
router.delete(
  "/:id",
  middlewares.validate(validators.memberIdSchema, "params"),
  controllers.deleteMember,
);

module.exports = router;
