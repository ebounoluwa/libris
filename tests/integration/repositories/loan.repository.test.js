const { prisma } = require("../../../lib/prisma");
const repositories = require("../../../src/repositories");
const { LOAN_STATUS } = require("../../../src/constants");
const views = require("../../../src/views");
const { buildBookPayload } = require("../../fixtures/books.fixture");
const { buildMemberPayload } = require("../../fixtures/members.fixture");
const { buildLoanPayload } = require("../../fixtures/loans.fixture");

describe("repositories/loan.repository (intégration)", () => {
  const createdLoanIds = [];
  const createdBookIds = [];
  const createdMemberIds = [];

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

  const createMember = async (overrides = {}) => {
    const created = await repositories.createMember(
      buildMemberPayload(overrides),
      views.MEMBER_VIEW,
    );
    createdMemberIds.push(created.id);
    return created;
  };

  const createLoan = async (bookId, memberId, overrides = {}) => {
    const loan = await repositories.createLoan(
      buildLoanPayload({ bookId, memberId, ...overrides }),
      views.LOAN_VIEW,
    );

    if (loan) {
      createdLoanIds.push(loan.id);
    }

    return loan;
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

  it("crée un prêt et décrémente le stock disponible dans une transaction", async () => {
    // Arrange
    const book = await createBook({ copiesTotal: 2 });
    const member = await createMember();

    // Act
    const loan = await createLoan(book.id, member.id);

    // Assert
    expect(loan).toMatchObject({
      bookId: book.id,
      memberId: member.id,
      status: LOAN_STATUS.ACTIVE,
      returnedAt: null,
      book: {
        id: book.id,
        title: book.title,
        author: book.author,
        isbn: book.isbn,
      },
      member: {
        id: member.id,
        name: member.name,
        email: member.email,
      },
    });
    expect(Number(loan.fineAmount)).toBe(0);
    expect(loan.dueAt.getTime()).toBeGreaterThan(loan.borrowedAt.getTime());
    const updatedBook = await repositories.findBookById(
      book.id,
      views.BOOK_VIEW,
    );
    expect(updatedBook.copiesAvailable).toBe(1);

    const found = await repositories.findLoanById(loan.id, views.LOAN_VIEW);
    expect(found).toMatchObject({ id: loan.id, bookId: book.id });
  });

  it("renvoie null pour un identifiant inconnu", async () => {
    // Act
    const found = await repositories.findLoanById(
      "00000000-0000-4000-8000-000000000000",
      views.LOAN_VIEW,
    );

    // Assert
    expect(found).toBeNull();
  });

  it("retourne null et conserve le stock lorsque aucun exemplaire n'est disponible", async () => {
    // Arrange
    const book = await createBook({ copiesTotal: 1 });
    const firstMember = await createMember();
    const secondMember = await createMember();
    await createLoan(book.id, firstMember.id);

    // Act
    const secondLoan = await createLoan(book.id, secondMember.id);

    // Assert
    expect(secondLoan).toBeNull();
    const loanCount = await repositories.countLoans({ bookId: book.id });
    expect(loanCount).toBe(1);
    const updatedBook = await repositories.findBookById(
      book.id,
      views.BOOK_VIEW,
    );
    expect(updatedBook.copiesAvailable).toBe(0);
  });

  it("empêche deux emprunts concurrents de réussir sur le dernier exemplaire", async () => {
    // Arrange
    const book = await createBook({ copiesTotal: 1 });
    const firstMember = await createMember();
    const secondMember = await createMember();

    // Act
    const results = await Promise.all([
      createLoan(book.id, firstMember.id),
      createLoan(book.id, secondMember.id),
    ]);

    // Assert
    const successes = results.filter(Boolean);
    const failures = results.filter((loan) => loan === null);
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    const loanCount = await repositories.countLoans({ bookId: book.id });
    expect(loanCount).toBe(1);
    const updatedBook = await repositories.findBookById(
      book.id,
      views.BOOK_VIEW,
    );
    expect(updatedBook.copiesAvailable).toBe(0);
  });

  it("liste, trie et pagine les prêts tout en comptant avec les mêmes filtres", async () => {
    // Arrange
    const book = await createBook({ copiesTotal: 3 });
    const member = await createMember();
    const older = await createLoan(book.id, member.id, {
      borrowedAt: new Date("2026-12-01T10:00:00.000Z"),
    });
    const middle = await createLoan(book.id, member.id, {
      borrowedAt: new Date("2026-12-02T10:00:00.000Z"),
    });
    const newer = await createLoan(book.id, member.id, {
      borrowedAt: new Date("2026-12-03T10:00:00.000Z"),
    });

    // Act
    const items = await repositories.findLoans(
      {
        where: { bookId: book.id },
        orderBy: { borrowedAt: "desc" },
        skip: 1,
        take: 1,
      },
      views.LOAN_VIEW,
    );
    const total = await repositories.countLoans({ bookId: book.id });
    const statusCount = await repositories.countLoans({
      bookId: book.id,
      status: LOAN_STATUS.ACTIVE,
    });

    // Assert
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe(middle.id);
    expect([older.id, middle.id, newer.id]).toContain(items[0].id);
    expect(total).toBe(3);
    expect(statusCount).toBe(3);
  });

  it("compte les prêts ACTIVE et OVERDUE d'un membre sans compter les prêts RETURNED", async () => {
    // Arrange
    const book = await createBook({ copiesTotal: 3 });
    const member = await createMember();
    await createLoan(book.id, member.id, { status: LOAN_STATUS.ACTIVE });
    await createLoan(book.id, member.id, { status: LOAN_STATUS.OVERDUE });
    await createLoan(book.id, member.id, {
      status: LOAN_STATUS.RETURNED,
      returnedAt: new Date(),
    });

    // Act
    const activeCount = await repositories.countActiveLoansByMember(member.id);
    const returnedCount = await repositories.countLoans({
      memberId: member.id,
      status: LOAN_STATUS.RETURNED,
    });

    // Assert
    expect(activeCount).toBe(2);
    expect(returnedCount).toBe(1);
  });

  it("indique si un membre a déjà un prêt actif ou en retard pour un livre", async () => {
    // Arrange
    const book = await createBook({ copiesTotal: 2 });
    const member = await createMember();

    // Act & Assert
    await expect(
      repositories.hasActiveLoanForBookAndMember(book.id, member.id),
    ).resolves.toBe(false);

    const activeLoan = await createLoan(book.id, member.id, {
      status: LOAN_STATUS.ACTIVE,
    });
    await expect(
      repositories.hasActiveLoanForBookAndMember(book.id, member.id),
    ).resolves.toBe(true);

    await repositories.updateLoanReturn(
      activeLoan.id,
      {
        status: LOAN_STATUS.RETURNED,
        returnedAt: new Date(),
        fineAmount: 0,
      },
      views.LOAN_VIEW,
    );
    await expect(
      repositories.hasActiveLoanForBookAndMember(book.id, member.id),
    ).resolves.toBe(false);

    await createLoan(book.id, member.id, { status: LOAN_STATUS.OVERDUE });
    await expect(
      repositories.hasActiveLoanForBookAndMember(book.id, member.id),
    ).resolves.toBe(true);
  });

  it("enregistre le retour d'un prêt et réincrémente le stock du livre", async () => {
    // Arrange
    const book = await createBook({ copiesTotal: 2 });
    const member = await createMember();
    const loan = await createLoan(book.id, member.id);
    const returnedAt = new Date("2026-12-20T10:00:00.000Z");

    // Act
    const returned = await repositories.updateLoanReturn(
      loan.id,
      {
        status: LOAN_STATUS.RETURNED,
        returnedAt,
        fineAmount: 1.5,
      },
      views.LOAN_VIEW,
    );

    // Assert
    expect(returned).toMatchObject({
      id: loan.id,
      status: LOAN_STATUS.RETURNED,
      returnedAt,
      book: { id: book.id },
      member: { id: member.id },
    });
    expect(Number(returned.fineAmount)).toBe(1.5);
    const updatedBook = await repositories.findBookById(
      book.id,
      views.BOOK_VIEW,
    );
    expect(updatedBook.copiesAvailable).toBe(2);

    const secondReturn = await repositories.updateLoanReturn(
      loan.id,
      {
        status: LOAN_STATUS.RETURNED,
        returnedAt: new Date(),
        fineAmount: 2,
      },
      views.LOAN_VIEW,
    );
    expect(secondReturn).toBeNull();
    const stillUpdatedBook = await repositories.findBookById(
      book.id,
      views.BOOK_VIEW,
    );
    expect(stillUpdatedBook.copiesAvailable).toBe(2);
  });

  it("ne dépasse pas copiesTotal lors de la réincrémentation du stock", async () => {
    // Arrange
    const book = await createBook({ copiesTotal: 1 });
    const member = await createMember();
    const loan = await createLoan(book.id, member.id);
    await prisma.book.update({
      where: { id: book.id },
      data: { copiesAvailable: 1 },
    });

    // Act
    await repositories.updateLoanReturn(
      loan.id,
      {
        status: LOAN_STATUS.RETURNED,
        returnedAt: new Date(),
        fineAmount: 0,
      },
      views.LOAN_VIEW,
    );

    // Assert
    const updatedBook = await repositories.findBookById(
      book.id,
      views.BOOK_VIEW,
    );
    expect(updatedBook.copiesAvailable).toBe(1);
  });

  it("bascule uniquement les prêts ACTIVE échus en OVERDUE et retourne le nombre mis à jour", async () => {
    // Arrange
    const now = new Date("2026-12-24T12:00:00.000Z");
    const pastDue = new Date("2026-12-20T12:00:00.000Z");
    const futureDue = new Date("2026-12-28T12:00:00.000Z");
    const book = await createBook({ copiesTotal: 4 });
    const member = await createMember();
    const activeOverdue = await createLoan(book.id, member.id, {
      status: LOAN_STATUS.ACTIVE,
      dueAt: pastDue,
    });
    const activeFuture = await createLoan(book.id, member.id, {
      status: LOAN_STATUS.ACTIVE,
      dueAt: futureDue,
    });
    const returnedOverdue = await createLoan(book.id, member.id, {
      status: LOAN_STATUS.RETURNED,
      dueAt: pastDue,
      returnedAt: new Date(),
    });
    const alreadyOverdue = await createLoan(book.id, member.id, {
      status: LOAN_STATUS.OVERDUE,
      dueAt: pastDue,
    });
    const expectedCount = await prisma.loan.count({
      where: { status: LOAN_STATUS.ACTIVE, dueAt: { lt: now } },
    });

    // Act
    const updatedCount = await repositories.markOverdueLoans(now);

    // Assert
    expect(updatedCount).toBe(expectedCount);
    const findStatus = async (id) =>
      (await repositories.findLoanById(id, views.LOAN_VIEW)).status;
    await expect(findStatus(activeOverdue.id)).resolves.toBe(
      LOAN_STATUS.OVERDUE,
    );
    await expect(findStatus(activeFuture.id)).resolves.toBe(LOAN_STATUS.ACTIVE);
    await expect(findStatus(returnedOverdue.id)).resolves.toBe(
      LOAN_STATUS.RETURNED,
    );
    await expect(findStatus(alreadyOverdue.id)).resolves.toBe(
      LOAN_STATUS.OVERDUE,
    );
  });
});
