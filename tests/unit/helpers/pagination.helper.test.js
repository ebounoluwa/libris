const helpers = require("../../../src/helpers");

describe("helpers/pagination.helper", () => {
  it("normalise les valeurs par défaut", () => {
    // Act
    const result = helpers.normalizePagination();

    // Assert
    expect(result).toEqual({ page: 1, limit: 20, skip: 0, take: 20 });
  });

  it("calcule le décalage pour une page personnalisée", () => {
    // Act
    const result = helpers.normalizePagination({ page: 3, limit: 10 });

    // Assert
    expect(result).toEqual({ page: 3, limit: 10, skip: 20, take: 10 });
  });

  it("construit les métadonnées avec le nombre total de pages", () => {
    // Act
    const meta = helpers.buildPaginationMeta({
      page: 2,
      limit: 20,
      total: 45,
    });

    // Assert
    expect(meta).toEqual({ page: 2, limit: 20, total: 45, totalPages: 3 });
  });

  it("renvoie totalPages à 0 quand la liste est vide", () => {
    // Act
    const meta = helpers.buildPaginationMeta({
      page: 1,
      limit: 20,
      total: 0,
    });

    // Assert
    expect(meta.totalPages).toBe(0);
  });
});
