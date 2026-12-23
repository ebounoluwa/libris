const { prisma } = require("../../../lib/prisma");
const repositories = require("../../../src/repositories");
const { LOAN_STATUS } = require("../../../src/constants");
const views = require("../../../src/views");
const {
  buildBookPayload,
  uniqueIsbn,
} = require("../../fixtures/books.fixture");
const { uniqueEmail } = require("../../fixtures/users.fixture");

describe("repositories/book.repository (intégration)", () => {
  const createdBookIds = [];
  const createdLoanIds = [];
  const createdMemberIds = [];

  const createBook = async (overrides = {}) => {
    const created = await repositories.createBook(
      buildBookPayload(overrides),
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

  it("crée puis retrouve un livre par son identifiant avec la projection demandée", async () => {
    // Arrange
    const payload = buildBookPayload();

    // Act
    const created = await repositories.createBook(payload, views.BOOK_VIEW);
    createdBookIds.push(created.id);
    const found = await repositories.findBookById(created.id, views.BOOK_VIEW);
    const summary = await repositories.findBookById(
      created.id,
      views.BOOK_SUMMARY_VIEW,
    );

    // Assert
    expect(created).toMatchObject(payload);
    expect(created.id).toBeDefined();
    expect(found).toMatchObject({ id: created.id, ...payload });
    expect(summary).toMatchObject({
      id: created.id,
      title: payload.title,
      author: payload.author,
      isbn: payload.isbn,
    });
    expect(summary).not.toHaveProperty("copiesTotal");
    expect(summary).not.toHaveProperty("copiesAvailable");
  });

  it("renvoie null pour un identifiant inconnu", async () => {
    // Act
    const found = await repositories.findBookById(
      "00000000-0000-4000-8000-000000000000",
      views.BOOK_VIEW,
    );

    // Assert
    expect(found).toBeNull();
  });

  it("liste, trie et pagine les livres tout en comptant avec les mêmes filtres", async () => {
    // Arrange
    const token = uniqueIsbn();
    const where = {
      isbn: {
        in: [token, uniqueIsbn(), uniqueIsbn()],
      },
    };
    await createBook({ title: `Zeta ${token}`, isbn: where.isbn.in[0] });
    await createBook({ title: `Alpha ${token}`, isbn: where.isbn.in[1] });
    await createBook({ title: `Beta ${token}`, isbn: where.isbn.in[2] });

    // Act
    const items = await repositories.findBooks(
      {
        where,
        orderBy: { title: "asc" },
        skip: 1,
        take: 1,
      },
      views.BOOK_SUMMARY_VIEW,
    );
    const total = await repositories.countBooks(where);

    // Assert
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe(`Beta ${token}`);
    expect(items[0]).not.toHaveProperty("copiesTotal");
    expect(total).toBe(3);
  });

  it("retrouve un livre via une recherche insensible à la casse", async () => {
    // Arrange
    const token = `SearchToken${Math.floor(Math.random() * 10 ** 9)}`;
    await createBook({ title: `Titre ${token}` });

    // Act
    const items = await repositories.findBooks(
      {
        where: {
          title: { contains: token.toLowerCase(), mode: "insensitive" },
        },
        orderBy: { title: "asc" },
        skip: 0,
        take: 20,
      },
      views.BOOK_VIEW,
    );

    // Assert
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe(`Titre ${token}`);
  });

  it("filtre les livres disponibles avec un where fourni", async () => {
    // Arrange
    const token = uniqueIsbn();
    const first = await createBook({
      title: `Dispo ${token}`,
      isbn: token,
      copiesTotal: 2,
      copiesAvailable: 2,
    });
    const second = await createBook({
      title: `Indispo ${token}`,
      isbn: uniqueIsbn(),
      copiesTotal: 2,
      copiesAvailable: 2,
    });
    await repositories.updateBook(
      second.id,
      { copiesAvailable: 0 },
      views.BOOK_VIEW,
    );

    // Act
    const items = await repositories.findBooks(
      {
        where: {
          OR: [
            { id: first.id, copiesAvailable: { gt: 0 } },
            { id: second.id, copiesAvailable: { gt: 0 } },
          ],
        },
        orderBy: { title: "asc" },
        skip: 0,
        take: 20,
      },
      views.BOOK_VIEW,
    );

    // Assert
    expect(items.map((book) => book.id)).toEqual([first.id]);
  });

  it("met à jour un livre avec la projection fournie", async () => {
    // Arrange
    const created = await createBook();

    // Act
    const updated = await repositories.updateBook(
      created.id,
      { title: "Clean Architecture", copiesTotal: 5, copiesAvailable: 4 },
      views.BOOK_VIEW,
    );

    // Assert
    expect(updated).toMatchObject({
      id: created.id,
      title: "Clean Architecture",
      copiesTotal: 5,
      copiesAvailable: 4,
    });
  });

  it("supprime un livre par son identifiant", async () => {
    // Arrange
    const created = await createBook();

    // Act
    await repositories.deleteBook(created.id);
    const found = await repositories.findBookById(created.id, views.BOOK_VIEW);

    // Assert
    expect(found).toBeNull();
  });

  it("compte les prêts actifs et historiques référencant un livre", async () => {
    // Arrange
    const book = await createBook();
    const member = await prisma.member.create({
      data: { name: "Membre Test", email: uniqueEmail("loan") },
    });
    createdMemberIds.push(member.id);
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
    const count = await repositories.countLoansByBook(book.id);

    // Assert
    expect(count).toBe(2);
  });

  it("renvoie 0 prêt pour un livre sans prêt", async () => {
    // Arrange
    const book = await createBook();

    // Act
    const count = await repositories.countLoansByBook(book.id);

    // Assert
    expect(count).toBe(0);
  });
});
