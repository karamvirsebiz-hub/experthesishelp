const SECTIONS = [
  { key: "preliminary", label: "Preliminary pages", share: 8 },
  { key: "introduction", label: "Chapter 1 - Introduction", share: 12 },
  { key: "literatureReview", label: "Chapter 2 - Literature Review", share: 25 },
  { key: "methodology", label: "Chapter 3 - Research Methodology", share: 15 },
  { key: "results", label: "Chapter 4 - Data Analysis and Results", share: 20 },
  { key: "discussion", label: "Chapter 5 - Discussion", share: 8 },
  { key: "conclusion", label: "Chapter 6 - Conclusion and Recommendations", share: 5 },
  { key: "references", label: "References / Bibliography", share: 5 },
  { key: "appendices", label: "Appendices", share: 2 },
];

function createThesisPagePlan(totalPages) {
  if (!Number.isInteger(totalPages) || totalPages < 75 || totalPages > 300) {
    throw new RangeError("Thesis plan length must be an integer from 75 to 300 pages.");
  }

  const allocations = SECTIONS.map((section, index) => {
    const exactPages = (totalPages * section.share) / 100;
    const pages = Math.floor(exactPages);
    return {
      ...section,
      pages,
      remainder: exactPages - pages,
      order: index,
    };
  });

  let pagesLeft = totalPages - allocations.reduce((sum, section) => sum + section.pages, 0);
  const remainderOrder = [...allocations].sort(
    (left, right) => right.remainder - left.remainder || left.order - right.order
  );
  for (let index = 0; index < pagesLeft; index += 1) {
    remainderOrder[index].pages += 1;
  }

  return {
    totalPages,
    sections: allocations.map(({ key, label, share, pages }) => ({ key, label, share, pages })),
  };
}

module.exports = { createThesisPagePlan };
