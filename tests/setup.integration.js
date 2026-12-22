const fs = require("fs");
const path = require("path");

/**
 * Charge `.env.test` s'il existe, sans écraser les variables déjà définies.
 * À défaut, la configuration de test retombe sur `.env` (base de dev locale).
 */
const envTestPath = path.resolve(process.cwd(), ".env.test");
if (fs.existsSync(envTestPath)) {
  require("dotenv").config({ path: envTestPath });
}

// Seuil élevé par défaut pour ne pas bloquer les scénarios HTTP répétés des tests.
process.env.RATE_LIMIT_AUTH_MAX = process.env.RATE_LIMIT_AUTH_MAX || "1000";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL est requis pour les tests d’intégration (voir .env.test.example).",
  );
}

jest.setTimeout(30000);
