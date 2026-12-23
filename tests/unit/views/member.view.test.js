const views = require("../../../src/views");

describe("views/member.view", () => {
  it("expose tous les champs du contrat dans MEMBER_VIEW", () => {
    // Assert
    expect(views.MEMBER_VIEW).toEqual({
      id: true,
      name: true,
      email: true,
      phone: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    });
  });

  it("expose une projection résumée réutilisable par les prêts", () => {
    // Assert
    expect(views.MEMBER_SUMMARY_VIEW).toEqual({
      id: true,
      name: true,
      email: true,
    });
    expect(views.MEMBER_SUMMARY_VIEW).not.toHaveProperty("phone");
    expect(views.MEMBER_SUMMARY_VIEW).not.toHaveProperty("status");
    expect(views.MEMBER_SUMMARY_VIEW).not.toHaveProperty("createdAt");
    expect(views.MEMBER_SUMMARY_VIEW).not.toHaveProperty("updatedAt");
  });
});
