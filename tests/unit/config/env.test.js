jest.mock("dotenv", () => ({ config: jest.fn() }));

const ENV_KEYS = [
  "NODE_ENV",
  "PORT",
  "DATABASE_URL",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "JWT_ACCESS_EXPIRES_IN",
  "JWT_REFRESH_EXPIRES_IN",
  "REFRESH_COOKIE_NAME",
  "SESSION_EXPIRES_IN",
  "ARGON2_MEMORY_COST",
  "ARGON2_TIME_COST",
  "ARGON2_PARALLELISM",
  "ARGON2_HASH_LENGTH",
  "OTP_CODE_LENGTH",
  "OTP_MAX_ATTEMPTS",
  "OTP_TTL_MINUTES",
  "PASSWORD_RESET_TOKEN_TTL_MINUTES",
  "LOAN_DURATION_DAYS",
  "LOAN_MAX_ACTIVE_PER_MEMBER",
  "FINE_PER_DAY",
  "RATE_LIMIT_WINDOW_MINUTES",
  "RATE_LIMIT_AUTH_MAX",
  "EMAIL_PROVIDER",
  "EMAIL_FROM",
  "EMAIL_SENDER_NAME",
  "EMAIL_HOST",
  "EMAIL_PORT",
  "EMAIL_SECURE",
  "EMAIL_USER",
  "EMAIL_PASS",
  "EMAIL_API_KEY",
  "ALLOWED_ORIGINS",
  "FRONTEND_URL",
  "BACKEND_URL",
];

const baseEnv = () => ({
  DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
  JWT_ACCESS_SECRET: "a".repeat(32),
  JWT_REFRESH_SECRET: "b".repeat(32),
  EMAIL_FROM: "contact@example.com",
  EMAIL_HOST: "smtp.example.com",
  EMAIL_USER: "contact@example.com",
  EMAIL_PASS: "secret",
});

const loadConfig = () => {
  jest.resetModules();
  return require("../../../src/config/env");
};

describe("config/env", () => {
  const original = {};

  beforeAll(() => {
    for (const key of ENV_KEYS) original[key] = process.env[key];
  });

  beforeEach(() => {
    for (const key of ENV_KEYS) delete process.env[key];
    Object.assign(process.env, baseEnv());
  });

  afterAll(() => {
    for (const key of ENV_KEYS) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  });

  it("construit la configuration depuis un environnement valide", () => {
    // Arrange
    process.env.PORT = "4000";
    process.env.ALLOWED_ORIGINS = "http://a.com, http://b.com , ,";

    // Act
    const config = loadConfig();

    // Assert
    expect(config.port).toBe(4000);
    expect(config.nodeEnv).toBe("development");
    expect(config.databaseUrl).toBe(baseEnv().DATABASE_URL);
    expect(config.jwt.accessSecret).toBe(baseEnv().JWT_ACCESS_SECRET);
    expect(config.cors.allowedOrigins).toEqual([
      "http://a.com",
      "http://b.com",
    ]);
  });

  it("applique les valeurs par défaut", () => {
    // Act
    const config = loadConfig();

    // Assert
    expect(config.port).toBe(3000);
    expect(config.jwt.accessExpiresIn).toBe("15m");
    expect(config.jwt.refreshExpiresIn).toBe("7d");
    expect(config.jwt.refreshCookieName).toBe("refreshToken");
    expect(config.session).toEqual({ expiresIn: "12h" });
    expect(config.argon2).toEqual({
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
      hashLength: 32,
    });
    expect(config.otp).toEqual({
      codeLength: 6,
      maxAttempts: 5,
      ttlMinutes: 10,
    });
    expect(config.passwordReset).toEqual({ tokenTtlMinutes: 10 });
    expect(config.loans).toEqual({
      durationDays: 14,
      maxActivePerMember: 3,
      finePerDay: 0.5,
    });
    expect(config.rateLimit).toEqual({
      windowMinutes: 15,
      authMax: 10,
    });
    expect(config.email).toEqual({
      provider: "smtp",
      from: "contact@example.com",
      senderName: "API Bibliothèque",
      smtp: {
        host: "smtp.example.com",
        port: 587,
        secure: false,
        user: "contact@example.com",
        pass: "secret",
      },
      apiKey: undefined,
    });
  });

  it("échoue si DATABASE_URL est absent", () => {
    // Arrange
    delete process.env.DATABASE_URL;

    // Act & Assert
    expect(() => loadConfig()).toThrow(/DATABASE_URL/);
  });

  it("convertit la durée de session", () => {
    // Arrange
    process.env.SESSION_EXPIRES_IN = "24h";

    // Act
    const config = loadConfig();

    // Assert
    expect(config.session).toEqual({ expiresIn: "24h" });
  });

  it("échoue si un secret JWT est trop court", () => {
    // Arrange
    process.env.JWT_ACCESS_SECRET = "trop-court";

    // Act & Assert
    expect(() => loadConfig()).toThrow(/JWT_ACCESS_SECRET/);
  });

  it("échoue si un secret JWT de refresh est absent", () => {
    // Arrange
    delete process.env.JWT_REFRESH_SECRET;

    // Act & Assert
    expect(() => loadConfig()).toThrow(/JWT_REFRESH_SECRET/);
  });

  it("refuse un nom de cookie refresh vide", () => {
    // Arrange
    process.env.REFRESH_COOKIE_NAME = "";

    // Act & Assert
    expect(() => loadConfig()).toThrow(/REFRESH_COOKIE_NAME/);
  });

  it("échoue si NODE_ENV est invalide", () => {
    // Arrange
    process.env.NODE_ENV = "staging";

    // Act & Assert
    expect(() => loadConfig()).toThrow(/NODE_ENV/);
  });

  it("échoue si une valeur OTP est vide (mode strict)", () => {
    // Arrange
    process.env.OTP_CODE_LENGTH = "";

    // Act & Assert
    expect(() => loadConfig()).toThrow(/OTP_CODE_LENGTH/);
  });

  it("convertit la durée de vie du jeton de réinitialisation et refuse une valeur invalide", () => {
    // Arrange
    process.env.PASSWORD_RESET_TOKEN_TTL_MINUTES = "15";

    // Act
    const config = loadConfig();

    // Assert
    expect(config.passwordReset).toEqual({ tokenTtlMinutes: 15 });

    // Arrange
    process.env.PASSWORD_RESET_TOKEN_TTL_MINUTES = "0";

    // Act & Assert
    expect(() => loadConfig()).toThrow(/PASSWORD_RESET_TOKEN_TTL_MINUTES/);
  });

  it("convertit et expose la configuration Argon2", () => {
    // Arrange
    process.env.ARGON2_MEMORY_COST = "19456";
    process.env.ARGON2_TIME_COST = "2";
    process.env.ARGON2_PARALLELISM = "2";
    process.env.ARGON2_HASH_LENGTH = "64";

    // Act
    const config = loadConfig();

    // Assert
    expect(config.argon2).toEqual({
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 2,
      hashLength: 64,
    });
  });

  it("refuse des paramètres Argon2 invalides", () => {
    // Arrange
    process.env.ARGON2_TIME_COST = "0";

    // Act & Assert
    expect(() => loadConfig()).toThrow(/ARGON2_TIME_COST/);
  });

  it("convertit et expose la configuration des prêts", () => {
    // Arrange
    process.env.LOAN_DURATION_DAYS = "7";
    process.env.LOAN_MAX_ACTIVE_PER_MEMBER = "5";
    process.env.FINE_PER_DAY = "0.75";

    // Act
    const config = loadConfig();

    // Assert
    expect(config.loans).toEqual({
      durationDays: 7,
      maxActivePerMember: 5,
      finePerDay: 0.75,
    });
  });

  it("refuse des paramètres de prêts invalides", () => {
    // Arrange
    process.env.LOAN_DURATION_DAYS = "91";

    // Act & Assert
    expect(() => loadConfig()).toThrow(/LOAN_DURATION_DAYS/);

    // Arrange
    delete process.env.LOAN_DURATION_DAYS;
    process.env.LOAN_MAX_ACTIVE_PER_MEMBER = "0";

    // Act & Assert
    expect(() => loadConfig()).toThrow(/LOAN_MAX_ACTIVE_PER_MEMBER/);

    // Arrange
    delete process.env.LOAN_MAX_ACTIVE_PER_MEMBER;
    process.env.FINE_PER_DAY = "-0.01";

    // Act & Assert
    expect(() => loadConfig()).toThrow(/FINE_PER_DAY/);

    // Arrange
    process.env.FINE_PER_DAY = "0.505";

    // Act & Assert
    expect(() => loadConfig()).toThrow(/FINE_PER_DAY/);
  });

  it("convertit les paramètres de rate limiting et refuse une valeur invalide", () => {
    // Arrange
    process.env.RATE_LIMIT_WINDOW_MINUTES = "5";
    process.env.RATE_LIMIT_AUTH_MAX = "20";

    // Act
    const config = loadConfig();

    // Assert
    expect(config.rateLimit).toEqual({ windowMinutes: 5, authMax: 20 });

    // Arrange
    process.env.RATE_LIMIT_AUTH_MAX = "0";

    // Act & Assert
    expect(() => loadConfig()).toThrow(/RATE_LIMIT_AUTH_MAX/);
  });

  it("valide la configuration Brevo sans exiger les variables SMTP", () => {
    // Arrange
    process.env.EMAIL_PROVIDER = "brevo";
    process.env.EMAIL_API_KEY = "brevo-key";
    delete process.env.EMAIL_HOST;
    delete process.env.EMAIL_USER;
    delete process.env.EMAIL_PASS;

    // Act
    const config = loadConfig();

    // Assert
    expect(config.email.provider).toBe("brevo");
    expect(config.email.apiKey).toBe("brevo-key");
    expect(config.email.smtp.host).toBeUndefined();
  });

  it("échoue si le provider Brevo est sans clé API", () => {
    // Arrange
    process.env.EMAIL_PROVIDER = "brevo";
    delete process.env.EMAIL_API_KEY;

    // Act & Assert
    expect(() => loadConfig()).toThrow(/EMAIL_API_KEY/);
  });

  it("échoue si le provider SMTP est sans hôte", () => {
    // Arrange
    delete process.env.EMAIL_HOST;

    // Act & Assert
    expect(() => loadConfig()).toThrow(/EMAIL_HOST/);
  });

  it("échoue si EMAIL_FROM est absent", () => {
    // Arrange
    delete process.env.EMAIL_FROM;

    // Act & Assert
    expect(() => loadConfig()).toThrow(/EMAIL_FROM/);
  });

  it("accepte le provider fake uniquement en test", () => {
    // Arrange
    process.env.NODE_ENV = "test";
    process.env.EMAIL_PROVIDER = "fake";
    delete process.env.EMAIL_HOST;
    delete process.env.EMAIL_USER;
    delete process.env.EMAIL_PASS;

    // Act
    const config = loadConfig();

    // Assert
    expect(config.email.provider).toBe("fake");
  });

  it("refuse le provider fake hors test", () => {
    // Arrange
    process.env.EMAIL_PROVIDER = "fake";

    // Act & Assert
    expect(() => loadConfig()).toThrow(/EMAIL_PROVIDER/);
  });

  it("convertit EMAIL_SECURE en booléen", () => {
    // Arrange
    process.env.EMAIL_SECURE = "true";

    // Act
    const config = loadConfig();

    // Assert
    expect(config.email.smtp.secure).toBe(true);
  });
});
