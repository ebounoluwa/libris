const crypto = require("crypto");

const cryptoUtil = require("../../../src/utils/crypto.util");

describe("utils/crypto.util", () => {
  it("génère un UUID unique", () => {
    // Act
    const first = cryptoUtil.generateUuid();
    const second = cryptoUtil.generateUuid();

    // Assert
    expect(first).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(second).not.toBe(first);
  });

  it("calcule une empreinte SHA-256 hexadécimale déterministe", () => {
    // Act
    const hash = cryptoUtil.hashInSha("session-id");

    // Assert
    expect(hash).toBe(
      crypto.createHash("sha256").update("session-id").digest("hex"),
    );
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("hache un mot de passe avec Argon2", async () => {
    // Arrange
    const password = "SecretP@ssw0rd!";

    // Act
    const hash = await cryptoUtil.hashPassword(password);

    // Assert
    expect(hash).toBeTruthy();
    expect(hash).toMatch(/^\$argon2/);
  });

  it("vérifie un mot de passe correctement", async () => {
    // Arrange
    const password = "SecretP@ssw0rd!";
    const hash = await cryptoUtil.hashPassword(password);

    // Act
    const isValid = await cryptoUtil.verifyPassword(hash, password);

    // Assert
    expect(isValid).toBe(true);
  });

  it("rejette un mot de passe incorrect", async () => {
    // Arrange
    const password = "SecretP@ssw0rd!";
    const hash = await cryptoUtil.hashPassword(password);

    // Act
    const isValid = await cryptoUtil.verifyPassword(hash, "WrongPassword");

    // Assert
    expect(isValid).toBe(false);
  });

  it("génère un token de réinitialisation aléatoire", () => {
    // Act
    const first = cryptoUtil.generateResetToken();
    const second = cryptoUtil.generateResetToken();

    // Assert
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(second).toMatch(/^[0-9a-f]{64}$/);
    expect(first).not.toBe(second);
  });
});
