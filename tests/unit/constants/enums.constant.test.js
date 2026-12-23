const constants = require("../../../src/constants");

describe("constants — enums Prisma", () => {
  it("expose les valeurs de l'enum Role", () => {
    expect(constants.ROLE).toEqual({
      ADMIN: "ADMIN",
      LIBRARIAN: "LIBRARIAN",
    });
  });

  it("expose les valeurs de l'enum MemberStatus", () => {
    expect(constants.MEMBER_STATUS).toEqual({
      ACTIVE: "ACTIVE",
      SUSPENDED: "SUSPENDED",
    });
  });

  it("expose les valeurs de l'enum LoanStatus", () => {
    expect(constants.LOAN_STATUS).toEqual({
      ACTIVE: "ACTIVE",
      RETURNED: "RETURNED",
      OVERDUE: "OVERDUE",
    });
  });

  it("expose les valeurs de l'enum OtpPurpose", () => {
    expect(constants.OTP_PURPOSE).toEqual({
      EMAIL_VERIFICATION: "EMAIL_VERIFICATION",
      PASSWORD_RESET: "PASSWORD_RESET",
    });
  });
});
