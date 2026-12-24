const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");

const config = require("./config");
const routes = require("./routes");
const errors = require("./errors");
const { notFound, errorHandler } = require("./middlewares");

const app = express();

// Fait confiance à un proxy devant l'API pour que req.ip reflète l'IP cliente.
app.set("trust proxy", 1);

// Journalisation HTTP : format combiné en production, format concis en développement.
app.use(morgan(config.nodeEnv === "production" ? "combined" : "dev"));

// Sécurité HTTP, cookies httpOnly et parsing des corps JSON / URL-encodés.
app.use(helmet());
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS : liste blanche composée de ALLOWED_ORIGINS et de FRONTEND_URL.
const frontendOrigins = config.cors.frontendUrl
  ? config.cors.frontendUrl
      .split(",")
      .map((url) => url.trim())
      .filter(Boolean)
  : [];

const allowedOrigins = [...config.cors.allowedOrigins, ...frontendOrigins];

app.use(
  cors({
    origin: (origin, callback) => {
      // Requête sans en-tête Origin (curl, Postman, mobile) ou origine autorisée.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(errors.forbiddenError("Origine non autorisée par CORS."));
    },
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  }),
);

// Sonde simple pour vérifier que le serveur HTTP répond.
app.get("/", (req, res) => res.send("API is running"));

// Routeurs de domaine montés sous le préfixe versionné /api/v1.
app.use("/api/v1", routes);

// Dernier maillon : route inconnue puis traduction centralisée des erreurs.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
