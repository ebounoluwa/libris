const memberExistsRule = require("../../../src/rules/member.exists.rule");
const memberEmailAvailableRule = require("../../../src/rules/member.emailAvailable.rule");
const memberNotLoanedRule = require("../../../src/rules/member.notLoaned.rule");
const errors = require("../../../src/errors");

const captureError = (fn) => {
  try {
    fn();
    return null;
  } catch (error) {
    return error;
  }
};

describe("rules/member.exists.rule", () => {
  it("ne lève rien pour un membre existant", () => {
    // Act
    const error = captureError(() =>
      memberExistsRule.ensureMemberExists({ id: "member-1" }),
    );

    // Assert
    expect(error).toBeNull();
  });

  it("lève MEMBER_NOT_FOUND pour un membre absent", () => {
    // Act
    const error = captureError(() => memberExistsRule.ensureMemberExists(null));

    // Assert
    expect(error).toBeInstanceOf(errors.AppError);
    expect(error.statusCode).toBe(404);
    expect(error.errorCode).toBe(errors.ERROR_CODES.MEMBER_NOT_FOUND);
  });
});

describe("rules/member.emailAvailable.rule", () => {
  it("ne lève rien si aucun membre ne possède l’email", () => {
    // Act
    const error = captureError(() =>
      memberEmailAvailableRule.ensureMemberEmailAvailable(null),
    );

    // Assert
    expect(error).toBeNull();
  });

  it("ne lève rien si l’email appartient au membre courant", () => {
    // Act
    const error = captureError(() =>
      memberEmailAvailableRule.ensureMemberEmailAvailable(
        { id: "member-1" },
        "member-1",
      ),
    );

    // Assert
    expect(error).toBeNull();
  });

  it("lève MEMBER_EMAIL_ALREADY_EXISTS si un autre membre possède l’email", () => {
    // Act
    const error = captureError(() =>
      memberEmailAvailableRule.ensureMemberEmailAvailable(
        { id: "member-2" },
        "member-1",
      ),
    );

    // Assert
    expect(error).toBeInstanceOf(errors.AppError);
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe(
      errors.ERROR_CODES.MEMBER_EMAIL_ALREADY_EXISTS,
    );
  });
});

describe("rules/member.notLoaned.rule", () => {
  it("ne lève rien sans prêt", () => {
    // Act
    const error = captureError(() =>
      memberNotLoanedRule.ensureMemberNotLoaned(0),
    );

    // Assert
    expect(error).toBeNull();
  });

  it("lève MEMBER_HAS_LOANS si au moins un prêt existe", () => {
    // Act
    const error = captureError(() =>
      memberNotLoanedRule.ensureMemberNotLoaned(1),
    );

    // Assert
    expect(error).toBeInstanceOf(errors.AppError);
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe(errors.ERROR_CODES.MEMBER_HAS_LOANS);
  });
});
