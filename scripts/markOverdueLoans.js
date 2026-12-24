const dns = require("dns");

dns.setDefaultResultOrder("ipv4first");

const services = require("../src/services");
const { prisma } = require("../lib/prisma");

/**
 * Bascule les prêts échus en OVERDUE et affiche le nombre de prêts mis à jour.
 */
const markOverdueLoans = async () => {
  try {
    const count = await services.markOverdueLoans();

    console.log(`Prêts passés en OVERDUE : ${count}`);

    return count;
  } catch (error) {
    console.error("Échec de la mise à jour des prêts échus :", error);
    process.exitCode = 1;

    return null;
  } finally {
    await prisma.$disconnect();
  }
};

if (require.main === module) {
  markOverdueLoans();
}

module.exports = { markOverdueLoans };
