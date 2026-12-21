const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const config = require('./config');
const routes = require('./routes');
const errors = require('./errors');
const { notFound, errorHandler } = require('./middlewares');

const app = express();

// Journalise chaque requête HTTP : format 'combined' en production, 'dev' sinon.
app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));

// Ajoute les en-têtes de sécurité HTTP recommandés.
app.use(helmet());

// Parse le cookie refreshToken (httpOnly) dans req.cookies.
app.use(cookieParser());

// Parse les corps JSON et URL-encodés dans req.body.
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS : extrait les origines séparées par des virgules de FRONTEND_URL.
const frontendOrigins = config.cors.frontendUrl
    ? config.cors.frontendUrl
          .split(',')
          .map((url) => url.trim())
          .filter(Boolean)
    : [];

// Concatène ALLOWED_ORIGINS et FRONTEND_URL en une liste blanche unique.
const allowedOrigins = [...config.cors.allowedOrigins, ...frontendOrigins];

app.use(
    cors({
        origin: (origin, callback) => {
            // Requêtes sans origin (Postman, curl, applications mobiles) ou origine autorisée.
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            // Toute autre origine est rejetée avec une AppError 403.
            return callback(errors.forbiddenError('Origine non autorisée par CORS.'));
        },
        credentials: true,
        allowedHeaders: ['Content-Type', 'Authorization'],
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    }),
);

// Sonde simple pour vérifier que le serveur HTTP répond.
app.get('/', (req, res) => res.send('API is running'));

// Monte les routeurs de domaine sous le préfixe versionné /api/v1.
app.use('/api/v1', routes);

// Dernier maillon : 404 si aucune route ne correspond, puis traduction des erreurs.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
