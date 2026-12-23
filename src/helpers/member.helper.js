const repositories = require("../repositories");
const builders = require("../builders");
const views = require("../views");
const memberRules = require("../rules/member.rules");
const pagination = require("./pagination.helper");

/** Recherche le membre portant un email donné, ou null s'il n'existe pas. */
const findMemberByEmail = async (email) => {
  const [member] = await repositories.findMembers(
    { where: { email }, skip: 0, take: 1 },
    views.MEMBER_SUMMARY_VIEW,
  );

  return member ?? null;
};

/**
 * Retourne une page de membres filtrée, triée par nom et enrichie des métadonnées.
 */
exports.listMembers = async ({ page, limit, search, status } = {}) => {
  const where = {};

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
    ];
  }

  if (status) {
    where.status = status;
  }

  const paginationParams = pagination.normalizePagination({ page, limit });
  const [items, total] = await Promise.all([
    repositories.findMembers(
      {
        where,
        orderBy: { name: "asc" },
        skip: paginationParams.skip,
        take: paginationParams.take,
      },
      views.MEMBER_VIEW,
    ),
    repositories.countMembers(where),
  ]);

  return {
    items,
    meta: pagination.buildPaginationMeta({
      page: paginationParams.page,
      limit: paginationParams.limit,
      total,
    }),
  };
};

/**
 * Retourne le membre correspondant à l'identifiant ou lève MEMBER_NOT_FOUND.
 */
exports.getMemberById = async (id) => {
  const member = await repositories.findMemberById(id, views.MEMBER_VIEW);
  memberRules.ensureMemberExists(member);

  return member;
};

/**
 * Prépare le payload de création d'un membre après vérification de l'unicité de l'email.
 */
exports.prepareMemberCreation = async ({ name, email, phone }) => {
  const existingMember = await findMemberByEmail(email);
  memberRules.ensureMemberEmailAvailable(existingMember);

  return builders.buildMemberCreatePayload({ name, email, phone });
};

/**
 * Prépare le payload de mise à jour partielle d'un membre.
 */
exports.prepareMemberUpdate = async (id, data) => {
  const currentMember = await repositories.findMemberById(
    id,
    views.MEMBER_VIEW,
  );
  memberRules.ensureMemberExists(currentMember);

  if (data.email !== undefined) {
    const existingMember = await findMemberByEmail(data.email);
    memberRules.ensureMemberEmailAvailable(existingMember, currentMember.id);
  }

  return builders.buildMemberUpdatePayload({
    name: data.name,
    email: data.email,
    phone: data.phone,
  });
};

/**
 * Prépare le payload de changement de statut d'un membre.
 */
exports.prepareMemberStatusUpdate = async (id, { status }) => {
  const currentMember = await repositories.findMemberById(
    id,
    views.MEMBER_VIEW,
  );
  memberRules.ensureMemberExists(currentMember);

  return { status };
};

/**
 * Vérifie qu'un membre existe et qu'aucun prêt ne le référence avant suppression.
 */
exports.prepareMemberDeletion = async (id) => {
  const member = await repositories.findMemberById(
    id,
    views.MEMBER_SUMMARY_VIEW,
  );
  memberRules.ensureMemberExists(member);

  const loanCount = await repositories.countLoansByMember(id);
  memberRules.ensureMemberNotLoaned(loanCount);
};
