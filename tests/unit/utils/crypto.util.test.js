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
    const hash = cryptoUtil.hashSha256("session-id");

    // Assert
    expect(hash).toBe(
      crypto.createHash("sha256").update("session-id").digest("hex"),
    );
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
});
