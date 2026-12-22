const crypto = require("crypto");
const argon2 = require("argon2");
const config = require("../../../src/config");
const utils = require("../../../src/utils");

describe("utils/otp.util", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("génère un code numérique de la longueur demandée en conservant les zéros initiaux", () => {
    // Arrange
    const spy = jest.spyOn(crypto, "randomInt");
    [0, 0, 1, 2, 3, 4].forEach((value) => spy.mockReturnValueOnce(value));

    // Act
    const code = utils.generateOtpCode(6);

    // Assert
    expect(code).toBe("001234");
    expect(spy).toHaveBeenCalledTimes(6);
    expect(spy).toHaveBeenNthCalledWith(1, 0, 10);
  });

  it("hache le code avec argon2 sans stocker le code en clair", async () => {
    // Act
    const hash = await utils.hashOtpCode("001234");

    // Assert
    expect(hash).not.toBe("001234");
    await expect(argon2.verify(hash, "001234")).resolves.toBe(true);
  });

  it("applique les paramètres Argon2 explicites au hachage OTP", async () => {
    // Arrange
    const hash = jest.spyOn(argon2, "hash");

    // Act
    await utils.hashOtpCode("001234");

    // Assert
    expect(hash).toHaveBeenCalledWith("001234", {
      memoryCost: config.argon2.memoryCost,
      timeCost: config.argon2.timeCost,
      parallelism: config.argon2.parallelism,
      hashLength: config.argon2.hashLength,
    });
  });

  it("vérifie un code OTP en clair contre son hash", async () => {
    // Arrange
    const hash = await utils.hashOtpCode("001234");

    // Act & Assert
    await expect(utils.verifyOtpCode("001234", hash)).resolves.toBe(true);
    await expect(utils.verifyOtpCode("999999", hash)).resolves.toBe(false);
  });
});
