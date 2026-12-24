const Joi = require("joi");
require("dotenv").config();

/**
 * Configuration et validation des variables d'environnement.
 *
 * Ce module charge les variables depuis `.env` et valide leur présence et leur
 * format avec Joi. L'application ne démarre pas si la configuration est invalide.
 *
 * Usage :
 *   const config = require('../config');
 *   jwt.sign(payload, config.jwt.accessSecret);
 */
const envSchema = Joi.object({
  // Application
  NODE_ENV: Joi.string()
    .valid("development", "production", "test")
    .default("development"),
  PORT: Joi.number().default(3000),

  // Base de données
  DATABASE_URL: Joi.string()
    .required()
    .description("URL de connexion PostgreSQL"),

  // JWT
  JWT_ACCESS_SECRET: Joi.string()
    .min(32)
    .required()
    .description("Secret JWT (32 caractères minimum)"),
  JWT_REFRESH_SECRET: Joi.string()
    .min(32)
    .required()
    .description("Secret JWT de refresh (32 caractères minimum)"),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default("7d"),
  REFRESH_COOKIE_NAME: Joi.string().trim().min(1).default("refreshToken"),
  SESSION_EXPIRES_IN: Joi.string().default("12h"),

  // Argon2
  ARGON2_MEMORY_COST: Joi.number().integer().min(8).default(65536),
  ARGON2_TIME_COST: Joi.number().integer().min(1).default(3),
  ARGON2_PARALLELISM: Joi.number().integer().min(1).default(4),
  ARGON2_HASH_LENGTH: Joi.number().integer().min(4).default(32),

  // OTP
  OTP_CODE_LENGTH: Joi.number().integer().min(4).max(10).default(6),
  OTP_MAX_ATTEMPTS: Joi.number().integer().min(1).default(5),
  OTP_TTL_MINUTES: Joi.number().integer().min(1).default(10),
  PASSWORD_RESET_TOKEN_TTL_MINUTES: Joi.number().integer().min(1).default(10),

  // Prêts
  LOAN_DURATION_DAYS: Joi.number().integer().min(1).max(90).default(14),
  LOAN_MAX_ACTIVE_PER_MEMBER: Joi.number().integer().min(1).max(20).default(3),
  FINE_PER_DAY: Joi.number()
    .min(0)
    .custom((value, helpers) => {
      if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-8) {
        return helpers.message('"FINE_PER_DAY" doit avoir au plus 2 décimales');
      }
      return value;
    }, "validation à 2 décimales")
    .default(0.5),

  // Email
  EMAIL_PROVIDER: Joi.when("NODE_ENV", {
    is: "test",
    then: Joi.string().valid("smtp", "brevo", "fake").default("smtp"),
    otherwise: Joi.string().valid("smtp", "brevo").default("smtp"),
  }),
  EMAIL_FROM: Joi.string()
    .email()
    .required()
    .description("Adresse d'expédition des emails"),
  EMAIL_SENDER_NAME: Joi.string().trim().min(1).default("API Bibliothèque"),
  EMAIL_HOST: Joi.string().trim().min(1).when("EMAIL_PROVIDER", {
    is: "smtp",
    then: Joi.required(),
  }),
  EMAIL_PORT: Joi.number().integer().min(1).max(65535).default(587),
  EMAIL_SECURE: Joi.boolean().default(false),
  EMAIL_USER: Joi.string().trim().min(1).when("EMAIL_PROVIDER", {
    is: "smtp",
    then: Joi.required(),
  }),
  EMAIL_PASS: Joi.string().min(1).when("EMAIL_PROVIDER", {
    is: "smtp",
    then: Joi.required(),
  }),
  EMAIL_API_KEY: Joi.string().trim().min(1).when("EMAIL_PROVIDER", {
    is: "brevo",
    then: Joi.required(),
  }),

  // Rate limiting
  RATE_LIMIT_WINDOW_MINUTES: Joi.number()
    .integer()
    .min(1)
    .max(1440)
    .default(15),
  RATE_LIMIT_AUTH_MAX: Joi.number().integer().min(1).max(100000).default(10),

  // CORS
  ALLOWED_ORIGINS: Joi.string()
    .allow("")
    .description("Origines CORS autorisées, séparées par des virgules"),
  FRONTEND_URL: Joi.string().allow(""),
  BACKEND_URL: Joi.string().uri().allow(""),
}).unknown();

const { error, value: envVars } = envSchema.validate(process.env, {
  abortEarly: false,
  convert: true,
});

if (error) {
  const details = error.details
    .map((detail) => `  - ${detail.message}`)
    .join("\n");

  throw new Error(`Erreur de validation de la configuration:\n${details}`);
}

const splitOrigins = (value) =>
  value
    ? value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
    : [];

module.exports = {
  port: envVars.PORT,
  nodeEnv: envVars.NODE_ENV,
  databaseUrl: envVars.DATABASE_URL,

  cors: {
    allowedOrigins: splitOrigins(envVars.ALLOWED_ORIGINS),
    frontendUrl: envVars.FRONTEND_URL,
    backendUrl: envVars.BACKEND_URL,
  },

  jwt: {
    accessSecret: envVars.JWT_ACCESS_SECRET,
    refreshSecret: envVars.JWT_REFRESH_SECRET,
    accessExpiresIn: envVars.JWT_ACCESS_EXPIRES_IN,
    refreshExpiresIn: envVars.JWT_REFRESH_EXPIRES_IN,
    refreshCookieName: envVars.REFRESH_COOKIE_NAME,
  },

  session: {
    expiresIn: envVars.SESSION_EXPIRES_IN,
  },

  rateLimit: {
    windowMinutes: envVars.RATE_LIMIT_WINDOW_MINUTES,
    authMax: envVars.RATE_LIMIT_AUTH_MAX,
  },

  argon2: {
    memoryCost: envVars.ARGON2_MEMORY_COST,
    timeCost: envVars.ARGON2_TIME_COST,
    parallelism: envVars.ARGON2_PARALLELISM,
    hashLength: envVars.ARGON2_HASH_LENGTH,
  },

  otp: {
    codeLength: envVars.OTP_CODE_LENGTH,
    maxAttempts: envVars.OTP_MAX_ATTEMPTS,
    ttlMinutes: envVars.OTP_TTL_MINUTES,
  },

  passwordReset: {
    tokenTtlMinutes: envVars.PASSWORD_RESET_TOKEN_TTL_MINUTES,
  },

  loans: {
    durationDays: envVars.LOAN_DURATION_DAYS,
    maxActivePerMember: envVars.LOAN_MAX_ACTIVE_PER_MEMBER,
    finePerDay: envVars.FINE_PER_DAY,
  },

  email: {
    provider: envVars.EMAIL_PROVIDER,
    from: envVars.EMAIL_FROM,
    senderName: envVars.EMAIL_SENDER_NAME,
    smtp: {
      host: envVars.EMAIL_HOST,
      port: envVars.EMAIL_PORT,
      secure: envVars.EMAIL_SECURE,
      user: envVars.EMAIL_USER,
      pass: envVars.EMAIL_PASS,
    },
    apiKey: envVars.EMAIL_API_KEY,
  },
};
