const { prisma } = require("../../../lib/prisma");
const repositories = require("../../../src/repositories");
const { MEMBER_STATUS, LOAN_STATUS } = require("../../../src/constants");
const views = require("../../../src/views");
const { buildMemberPayload } = require("../../fixtures/members.fixture");
const { buildBookPayload } = require("../../fixtures/books.fixture");

describe("repositories/member.repository (intégration)", () => {
  const createdMemberIds = [];
  const createdBookIds = [];
  const createdLoanIds = [];

  const createMember = async (overrides = {}) => {
    const created = await repositories.createMember(
      buildMemberPayload(overrides),
      views.MEMBER_VIEW,
    );
    createdMemberIds.push(created.id);
    return created;
  };

  const createBook = async (overrides = {}) => {
    const payload = buildBookPayload(overrides);
    const created = await repositories.createBook(
      {
        ...payload,
        copiesAvailable: payload.copiesTotal,
      },
      views.BOOK_VIEW,
    );
    createdBookIds.push(created.id);
    return created;
  };

  afterEach(async () => {
    for (const id of createdLoanIds.splice(0)) {
      await prisma.loan.delete({ where: { id } }).catch(() => {});
    }
    for (const id of createdBookIds.splice(0)) {
      await prisma.book.delete({ where: { id } }).catch(() => {});
    }
    for (const id of createdMemberIds.splice(0)) {
      await prisma.member.delete({ where: { id } }).catch(() => {});
    }
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("crée puis retrouve un membre par son identifiant avec la projection demandée", async () => {
    // Arrange
    const payload = buildMemberPayload();

    // Act
    const created = await repositories.createMember(payload, views.MEMBER_VIEW);
    createdMemberIds.push(created.id);
    const found = await repositories.findMemberById(
      created.id,
      views.MEMBER_VIEW,
    );
    const summary = await repositories.findMemberById(
      created.id,
      views.MEMBER_SUMMARY_VIEW,
    );

    // Assert
    expect(created).toMatchObject(payload);
    expect(created.id).toBeDefined();
    expect(created.status).toBe(MEMBER_STATUS.ACTIVE);
    expect(found).toMatchObject({ id: created.id, ...payload });
    expect(summary).toMatchObject({
      id: created.id,
      name: payload.name,
      email: payload.email,
    });
    expect(summary).not.toHaveProperty("phone");
    expect(summary).not.toHaveProperty("status");
  });

  it("renvoie null pour un identifiant inconnu", async () => {
    // Act
    const found = await repositories.findMemberById(
      "00000000-0000-4000-8000-000000000000",
      views.MEMBER_VIEW,
    );

    // Assert
    expect(found).toBeNull();
  });

  it("liste, trie et pagine les membres tout en comptant avec les mêmes filtres", async () => {
    // Arrange
    const token = `Liste${Math.floor(Math.random() * 10 ** 9)}`;
    const emails = [
      `${token}-zeta@example.com`,
      `${token}-alpha@example.com`,
      `${token}-beta@example.com`,
    ];
    const where = { email: { in: emails } };
    await createMember({ name: `Zeta ${token}`, email: emails[0] });
    await createMember({ name: `Alpha ${token}`, email: emails[1] });
    await createMember({ name: `Beta ${token}`, email: emails[2] });

    // Act
    const items = await repositories.findMembers(
      {
        where,
        orderBy: { name: "asc" },
        skip: 1,
        take: 1,
      },
      views.MEMBER_SUMMARY_VIEW,
    );
    const total = await repositories.countMembers(where);

    // Assert
    expect(items).toHaveLength(1);
    expect(items[0].name).toBe(`Beta ${token}`);
    expect(items[0]).not.toHaveProperty("phone");
    expect(items[0]).not.toHaveProperty("status");
    expect(total).toBe(3);
  });

  it("retrouve les membres via une recherche insensible à la casse sur nom et email", async () => {
    // Arrange
    const token = `Search${Math.floor(Math.random() * 10 ** 9)}`;
    const first = await createMember({
      name: `Grace ${token}`,
      email: `${token}-one@example.com`,
    });
    const second = await createMember({
      name: "Alan Turing",
      email: `${token}-two@example.com`,
    });

    // Act
    const byName = await repositories.findMembers(
      {
        where: {
          OR: [
            { name: { contains: token.toLowerCase(), mode: "insensitive" } },
            { email: { contains: token.toLowerCase(), mode: "insensitive" } },
          ],
        },
        orderBy: { name: "asc" },
        skip: 0,
        take: 20,
      },
      views.MEMBER_VIEW,
    );
    const byEmail = await repositories.findMembers(
      {
        where: {
          OR: [
            { name: { contains: token.toUpperCase(), mode: "insensitive" } },
            { email: { contains: token.toUpperCase(), mode: "insensitive" } },
          ],
        },
        orderBy: { name: "asc" },
        skip: 0,
        take: 20,
      },
      views.MEMBER_VIEW,
    );

    // Assert
    expect(byName.map((member) => member.id)).toEqual([second.id, first.id]);
    expect(byEmail.map((member) => member.id)).toEqual([second.id, first.id]);
  });

  it("filtre les membres par statut avec un where fourni", async () => {
    // Arrange
    const token = `Statut${Math.floor(Math.random() * 10 ** 9)}`;
    const active = await createMember({
      name: `Actif ${token}`,
      email: `${token}-actif@example.com`,
    });
    const suspended = await createMember({
      name: `Suspendu ${token}`,
      email: `${token}-suspendu@example.com`,
    });
    await repositories.updateMember(
      suspended.id,
      { status: MEMBER_STATUS.SUSPENDED },
      views.MEMBER_VIEW,
    );

    // Act
    const items = await repositories.findMembers(
      {
        where: {
          email: { in: [active.email, suspended.email] },
          status: MEMBER_STATUS.SUSPENDED,
        },
        orderBy: { name: "asc" },
        skip: 0,
        take: 20,
      },
      views.MEMBER_SUMMARY_VIEW,
    );

    // Assert
    expect(items.map((member) => member.id)).toEqual([suspended.id]);
  });

  it("met à jour un membre avec la projection fournie", async () => {
    // Arrange
    const created = await createMember();

    // Act
    const updated = await repositories.updateMember(
      created.id,
      { name: "Alan Turing", phone: null, status: MEMBER_STATUS.SUSPENDED },
      views.MEMBER_VIEW,
    );

    // Assert
    expect(updated).toMatchObject({
      id: created.id,
      name: "Alan Turing",
      phone: null,
      status: MEMBER_STATUS.SUSPENDED,
    });
  });

  it("supprime un membre par son identifiant", async () => {
    // Arrange
    const created = await createMember();

    // Act
    await repositories.deleteMember(created.id);
    const found = await repositories.findMemberById(
      created.id,
      views.MEMBER_VIEW,
    );

    // Assert
    expect(found).toBeNull();
  });

  it("compte les prêts actifs et historiques référençant un membre", async () => {
    // Arrange
    const member = await createMember();
    const book = await createBook();
    const loanData = {
      bookId: book.id,
      memberId: member.id,
      dueAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    };
    const activeLoan = await prisma.loan.create({ data: loanData });
    const returnedLoan = await prisma.loan.create({
      data: {
        ...loanData,
        status: LOAN_STATUS.RETURNED,
        returnedAt: new Date(),
      },
    });
    createdLoanIds.push(activeLoan.id, returnedLoan.id);

    // Act
    const count = await repositories.countLoansByMember(member.id);

    // Assert
    expect(count).toBe(2);
  });

  it("renvoie 0 prêt pour un membre sans prêt", async () => {
    // Arrange
    const member = await createMember();

    // Act
    const count = await repositories.countLoansByMember(member.id);

    // Assert
    expect(count).toBe(0);
  });
});
