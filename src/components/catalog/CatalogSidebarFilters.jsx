import React from "react";
import { ALL_GENRES, ALL_PLATFORMS_LABEL, CATALOG_SORT_OPTIONS } from "../../config/catalog.js";

export default function CatalogSidebarFilters({
  activePlatform,
  activeGenre,
  platforms,
  query,
  setActivePlatform,
  setActiveGenre,
  setQuery,
  sort,
  setSort,
  showMobileFilters,
}) {
  const resetFilters = () => {
    setActivePlatform(ALL_PLATFORMS_LABEL);
    setActiveGenre(ALL_GENRES[0]);
    setQuery("");
    setSort("featured");
  };

  return (
    <div className={`sidebar-catalog-filters ${showMobileFilters ? "is-open" : ""}`} aria-label="Filtros del catálogo">
      <div className="sidebar-filter-heading"><span>EXPLORAR</span><strong>Filtros</strong></div>
      <label className="sidebar-search">
        <span aria-hidden="true">⌕</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar videojuegos…" aria-label="Buscar videojuegos" />
      </label>
      <label className="sidebar-filter-label">PLATAFORMA
        <select value={activePlatform} onChange={(event) => setActivePlatform(event.target.value)}>
          {[{ name: ALL_PLATFORMS_LABEL, slug: "todas" }, ...platforms].map((platform) => (
            <option key={platform.slug} value={platform.name}>{platform.name}</option>
          ))}
        </select>
      </label>
      <label className="sidebar-filter-label">GÉNERO
        <select value={activeGenre} onChange={(event) => setActiveGenre(event.target.value)}>
          {ALL_GENRES.map((genre) => <option key={genre} value={genre}>{genre === ALL_PLATFORMS_LABEL ? "Todos los géneros" : genre}</option>)}
        </select>
      </label>
      <label className="sidebar-filter-label">ORDENAR
        <select value={sort} onChange={(event) => setSort(event.target.value)}>
          {CATALOG_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <button className="sidebar-clear-filters" type="button" onClick={resetFilters}>Limpiar filtros</button>
    </div>
  );
}
