const uniqueIsbn = () =>
  `978${String(Math.floor(Math.random() * 10 ** 10)).padStart(10, "0")}`;

const buildBookPayload = (overrides = {}) => {
  const copiesTotal = overrides.copiesTotal ?? 3;

  return {
    title: "Clean Code",
    author: "Robert C. Martin",
    isbn: uniqueIsbn(),
    copiesTotal,
    copiesAvailable: copiesTotal,
    ...overrides,
  };
};

module.exports = { uniqueIsbn, buildBookPayload };
