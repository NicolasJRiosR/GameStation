import React, { Fragment } from "react";
import { ALL_GENRES, ALL_PLATFORMS_LABEL, CATALOG_SORT_OPTIONS } from "../../config/catalog.js";
import { getVisiblePages } from "../../features/games/catalogUtils.js";
import { GameCard } from "../games/GameCard.jsx";

export default function CatalogSection({
  activePlatform,
  activeGenre,
  query,
  sort,
  platforms,
  setActivePlatform,
  setActiveGenre,
  setQuery,
  setSort,
  totalGames,
  filteredTotal,
  gamesLoading,
  catalogLoading,
  gamesError,
  retryCatalog,
  games,
  handleOpenDetails,
  activeGame,
  currentPage,
  setCurrentPage,
  totalPages,
  pageSize,
}) {
  const resetFilters = () => {
    setActivePlatform(ALL_PLATFORMS_LABEL);
    setActiveGenre(ALL_GENRES[0]);
    setQuery("");
    setSort("featured");
  };

  return (
    <section className="catalog-section" id="catalogo" aria-labelledby="catalog-title">
      <div className="section-heading catalog-heading">
        <div>
          <span className="eyebrow">ENCUENTRA TU PARTIDA</span>
          <h2 id="catalog-title">Explora el catálogo</h2>
          <p className="section-description">Una biblioteca para cada tipo de jugador.</p>
        </div>
        <div className="catalog-total"><strong>{totalGames}</strong><span>JUEGOS<br />EN BIBLIOTECA</span></div>
      </div>

      <div className="mobile-catalog-filters" aria-label="Filtros del catálogo">
        <label className="mobile-catalog-search">
          <span aria-hidden="true">⌕</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar videojuegos…" aria-label="Buscar videojuegos" />
        </label>
        <label>Plataforma
          <select value={activePlatform} onChange={(event) => setActivePlatform(event.target.value)}>
            {[{ name: ALL_PLATFORMS_LABEL, slug: "todas" }, ...platforms].map((platform) => <option key={platform.slug} value={platform.name}>{platform.name}</option>)}
          </select>
        </label>
        <label>Género
          <select value={activeGenre} onChange={(event) => setActiveGenre(event.target.value)}>
            {ALL_GENRES.map((genre) => <option key={genre} value={genre}>{genre === ALL_PLATFORMS_LABEL ? "Todos los géneros" : genre}</option>)}
          </select>
        </label>
        <label>Ordenar
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            {CATALOG_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <button type="button" onClick={resetFilters}>Limpiar filtros</button>
      </div>

      <div className="catalog-status">
        <span>{filteredTotal} {filteredTotal === 1 ? "JUEGO ENCONTRADO" : "JUEGOS ENCONTRADOS"}</span>
        <span className="status-line" />
        <span>GAMESTATION LIBRARY</span>
      </div>

      {gamesLoading || catalogLoading ? (
        <div className="catalog-loading" role="status" aria-live="polite" aria-label="Cargando videojuegos">
          <p>{gamesLoading ? "Preparando la biblioteca…" : "Actualizando resultados…"}</p>
          <div className="grid catalog-skeleton-grid" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <div className="catalog-skeleton-card" key={index}>
                <div className="catalog-skeleton-cover" />
                <div className="catalog-skeleton-line" />
                <div className="catalog-skeleton-line short" />
              </div>
            ))}
          </div>
        </div>
      ) : gamesError ? (
        <div className="grid">
          <div className="empty" role="alert">
            <strong>No se pudo cargar la biblioteca</strong>
            <p>{gamesError}</p>
            <button type="button" className="catalog-retry-button" onClick={retryCatalog}>Reintentar</button>
          </div>
        </div>
      ) : totalGames === 0 ? (
        <div className="grid">
          <div className="empty">
            <strong>La biblioteca está vacía</strong>
            <p>Agrega videojuegos desde tu base de datos de Supabase para mostrarlos aquí.</p>
          </div>
        </div>
      ) : filteredTotal === 0 ? (
        <div className="grid">
          <div className="empty">
            <strong>No encontramos videojuegos</strong>
            <p>Prueba con otra búsqueda o cambia los filtros seleccionados.</p>
            <button type="button" className="catalog-retry-button" onClick={resetFilters}>Ver todos los juegos</button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid" aria-live="polite" aria-busy="false">
            {games.map((game) => (
              <GameCard key={game.id} game={game} onSelect={handleOpenDetails} selected={activeGame?.id === game.id} />
            ))}
          </div>
          {totalPages > 1 && (
            <nav className="catalog-pagination" aria-label="Paginación del catálogo">
              <button type="button" className="page-arrow" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1 || catalogLoading} aria-label="Página anterior">← <span>Anterior</span></button>
              <div className="page-numbers" aria-label={"Página " + currentPage + " de " + totalPages}>
                {getVisiblePages(totalPages, currentPage).map((page, index, pages) => (
                  <Fragment key={page}>
                    {index > 0 && page - pages[index - 1] > 1 && <span className="page-ellipsis" aria-hidden="true">…</span>}
                    <button type="button" className={currentPage === page ? "current" : ""} onClick={() => setCurrentPage(page)} disabled={catalogLoading} aria-label={"Ir a la página " + page} aria-current={currentPage === page ? "page" : undefined}>{page}</button>
                  </Fragment>
                ))}
              </div>
              <button type="button" className="page-arrow" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage === totalPages || catalogLoading} aria-label="Página siguiente"><span>Siguiente</span> →</button>
            </nav>
          )}
          <div className="catalog-page-caption" aria-live="polite">
            Mostrando {Math.min((currentPage - 1) * pageSize + 1, filteredTotal)}–{Math.min(currentPage * pageSize, filteredTotal)} de {filteredTotal} juegos
          </div>
        </>
      )}
    </section>
  );
}
