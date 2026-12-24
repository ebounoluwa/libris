const express = require("express");

/**
 * Routeur racine de l'API.
 *
 * Une route déclare uniquement : chemin + middlewares + contrôleur.
 * Aucune logique métier ici.
 */
const router = express.Router();

// Routes du domaine auth, montées sous /api/v1/auth par app.js.
router.use("/auth", require("./auth.routes"));

// Routes du domaine books, montées sous /api/v1/books par app.js.
router.use("/books", require("./book.routes"));

// Routes du domaine members, montées sous /api/v1/members par app.js.
router.use("/members", require("./member.routes"));

// Routes du domaine loans, montées sous /api/v1/loans par app.js.
router.use("/loans", require("./loan.routes"));

module.exports = router;
