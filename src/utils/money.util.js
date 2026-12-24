/**
 * Arrondit un montant à deux décimales.
 */
exports.roundMoney = (amount) => {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
};

/**
 * Formate un montant en chaîne décimale à deux décimales.
 */
exports.formatMoney = (amount) => {
  return exports.roundMoney(amount).toFixed(2);
};
