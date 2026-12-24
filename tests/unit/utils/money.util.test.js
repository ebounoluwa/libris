const utils = require("../../../src/utils");

describe("utils/money.util", () => {
  it("arrondit un montant à deux décimales", () => {
    // Act & Assert
    expect(utils.roundMoney(1.005)).toBe(1.01);
    expect(utils.roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(utils.roundMoney(0.5 * 3)).toBe(1.5);
  });

  it("formate un montant en chaîne décimale à deux décimales", () => {
    // Act & Assert
    expect(utils.formatMoney(0)).toBe("0.00");
    expect(utils.formatMoney(1.5)).toBe("1.50");
    expect(utils.formatMoney("2")).toBe("2.00");
    expect(utils.formatMoney(0.1 + 0.2)).toBe("0.30");
  });
});
