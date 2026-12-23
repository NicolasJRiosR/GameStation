export function platformLabel(platform) {
  return platform || "SIN CONSOLA ASIGNADA";
}

export function getVisiblePages(totalPages, currentPage) {
  return [...new Set([1, currentPage - 1, currentPage, currentPage + 1, totalPages]
    .filter((page) => page >= 1 && page <= totalPages))].sort((a, b) => a - b);
}
