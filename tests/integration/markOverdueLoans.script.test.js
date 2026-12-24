const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const { prisma } = require("../../lib/prisma");
const { LOAN_STATUS } = require("../../src/constants");
const utils = require("../../src/utils");
const { buildMemberPayload } = require("../fixtures/members.fixture");
const { buildBookPayload } = require("../fixtures/books.fixture");

const execFileAsync = promisify(execFile);
const DAY_MS = 24 * 60 * 60 * 1000;

describe("Script markOverdueLoans", () => {
  const loanIds = [];
  const bookIds = [];
  const memberIds = [];

  const cleanup = async () => {
    for (const id of loanIds.splice(0)) {
      await prisma.loan.delete({ where: { id } }).catch(() => {});
    }
    for (const id of bookIds.splice(0)) {
      await prisma.book.delete({ where: { id } }).catch(() => {});
    }
    for (const id of memberIds.splice(0)) {
      await prisma.member.delete({ where: { id } }).catch(() => {});
    }
  };

  afterEach(cleanup);

  afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  it("bascule uniquement les prêts ACTIVE échus en OVERDUE", async () => {
    // Arrange
    const now = Date.now();
    const book = await prisma.book.create({
      data: {
        ...buildBookPayload({ copiesTotal: 4 }),
        copiesAvailable: 0,
      },
    });
    bookIds.push(book.id);

    const member = await prisma.member.create({
      data: buildMemberPayload(),
    });
    memberIds.push(member.id);

    const pastDue = new Date(now - 2 * DAY_MS);
    const futureDue = new Date(now + 2 * DAY_MS);
    const borrowedAt = utils.addDays(pastDue, -14);

    const createLoan = async (data) => {
      const loan = await prisma.loan.create({
        data: { bookId: book.id, memberId: member.id, ...data },
      });
      loanIds.push(loan.id);
      return loan;
    };

    const activeOverdue = await createLoan({
      status: LOAN_STATUS.ACTIVE,
      borrowedAt,
      dueAt: pastDue,
    });
    const activeFuture = await createLoan({
      status: LOAN_STATUS.ACTIVE,
      borrowedAt,
      dueAt: futureDue,
    });
    const returnedOverdue = await createLoan({
      status: LOAN_STATUS.RETURNED,
      borrowedAt,
      dueAt: pastDue,
      returnedAt: new Date(now),
    });
    const alreadyOverdue = await createLoan({
      status: LOAN_STATUS.OVERDUE,
      borrowedAt,
      dueAt: pastDue,
    });

    // Act
    const { stdout } = await execFileAsync(
      process.execPath,
      ["scripts/markOverdueLoans.js"],
      {
        cwd: path.resolve(__dirname, "../.."),
        env: process.env,
      },
    );

    // Assert
    expect(stdout).toMatch(/Prêts passés en OVERDUE : \d+/);
    const statusOf = async (id) =>
      (await prisma.loan.findUnique({ where: { id } })).status;
    await expect(statusOf(activeOverdue.id)).resolves.toBe(LOAN_STATUS.OVERDUE);
    await expect(statusOf(activeFuture.id)).resolves.toBe(LOAN_STATUS.ACTIVE);
    await expect(statusOf(returnedOverdue.id)).resolves.toBe(
      LOAN_STATUS.RETURNED,
    );
    await expect(statusOf(alreadyOverdue.id)).resolves.toBe(
      LOAN_STATUS.OVERDUE,
    );
  });
});
