const argon2 = require("argon2");
const config = require("../../../src/config");
const password = require("../../../src/utils/password.util");

describe("utils/password.util", () => {
  const plainPassword = "secret123";

  it("hashe un mot de passe sans le stocker en clair", async () => {
    // Act
    const hash = await password.hash(plainPassword);

    // Assert
    expect(typeof hash).toBe("string");
    expect(hash).not.toBe(plainPassword);
  });

  it("applique les paramètres Argon2 explicites", async () => {
    // Arrange
    const hash = jest.spyOn(argon2, "hash");

    // Act
    await password.hash(plainPassword);

    // Assert
    expect(hash).toHaveBeenCalledWith(plainPassword, {
      memoryCost: config.argon2.memoryCost,
      timeCost: config.argon2.timeCost,
      parallelism: config.argon2.parallelism,
      hashLength: config.argon2.hashLength,
    });
    hash.mockRestore();
  });

  it("vérifie un mot de passe correct", async () => {
    // Arrange
    const hash = await password.hash(plainPassword);

    // Act
    const result = await password.verify(plainPassword, hash);

    // Assert
    expect(result).toBe(true);
  });

  it("rejette un mot de passe incorrect", async () => {
    // Arrange
    const hash = await password.hash(plainPassword);

    // Act
    const result = await password.verify("mauvais", hash);

    // Assert
    expect(result).toBe(false);
  });

  it("vérifie un mot de passe via verifyPassword", async () => {
    // Arrange
    const hash = await password.hash(plainPassword);

    // Act
    const result = await password.verifyPassword(plainPassword, hash);

    // Assert
    expect(result).toBe(true);
  });
});
