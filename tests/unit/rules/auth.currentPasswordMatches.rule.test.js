const rules = require("../../../src/rules");
const utils = require("../../../src/utils");
const errors = require("../../../src/errors");

describe("rules/auth.currentPasswordMatches.rule", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("ne lève rien pour un mot de passe actuel valide", async () => {
    // Arrange
    jest.spyOn(utils, "verifyPassword").mockResolvedValue(true);

    // Act & Assert
    await expect(
      rules.ensureCurrentPasswordMatches(
        { id: "user-1", passwordHash: "hash" },
        "Secret123!",
      ),
    ).resolves.toBe(undefined);
  });

  it("lève INVALID_CURRENT_PASSWORD pour un utilisateur absent sans vérifier de hash", async () => {
    // Arrange
    const verify = jest.spyOn(utils, "verifyPassword");

    // Act & Assert
    await expect(
      rules.ensureCurrentPasswordMatches(null, "Secret123!"),
    ).rejects.toMatchObject({
      statusCode: 400,
      errorCode: errors.ERROR_CODES.INVALID_CURRENT_PASSWORD,
      message: "Mot de passe actuel incorrect.",
    });
    expect(verify).not.toHaveBeenCalled();
  });

  it("lève INVALID_CURRENT_PASSWORD pour un mot de passe actuel incorrect", async () => {
    // Arrange
    jest.spyOn(utils, "verifyPassword").mockResolvedValue(false);

    // Act & Assert
    await expect(
      rules.ensureCurrentPasswordMatches(
        { id: "user-1", passwordHash: "hash" },
        "Mauvais123!",
      ),
    ).rejects.toMatchObject({
      statusCode: 400,
      errorCode: errors.ERROR_CODES.INVALID_CURRENT_PASSWORD,
      message: "Mot de passe actuel incorrect.",
    });
  });
});
