const { prisma } = require("../../lib/prisma");

/**
 * Recherche les membres correspondant aux critères fournis, avec la projection demandée.
 */
exports.findMembers = (
  { where = {}, orderBy = { name: "asc" }, skip = 0, take = 20 },
  views,
) =>
  prisma.member.findMany({
    where,
    orderBy,
    skip,
    take,
    select: views,
  });

/**
 * Compte les membres correspondant aux critères de filtre fournis.
 */
exports.countMembers = (where = {}) =>
  prisma.member.count({
    where,
  });

/**
 * Recherche un membre par son identifiant, avec la projection fournie.
 */
exports.findMemberById = (id, views) =>
  prisma.member.findUnique({
    where: { id },
    select: views,
  });

/**
 * Crée un membre, avec la projection fournie.
 */
exports.createMember = (data, views) =>
  prisma.member.create({
    data,
    select: views,
  });

/**
 * Met à jour un membre par son identifiant, avec la projection fournie.
 */
exports.updateMember = (id, data, views) =>
  prisma.member.update({
    where: { id },
    data,
    select: views,
  });

/**
 * Supprime un membre par son identifiant.
 */
exports.deleteMember = (id) =>
  prisma.member.delete({
    where: { id },
  });

/**
 * Compte les prêts (actifs ou historiques) référençant un membre.
 */
exports.countLoansByMember = (memberId) =>
  prisma.loan.count({
    where: { memberId },
  });
