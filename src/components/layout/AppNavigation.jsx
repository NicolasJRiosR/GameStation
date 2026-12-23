import React from "react";
import CatalogSidebarFilters from "../catalog/CatalogSidebarFilters.jsx";

export default function AppNavigation({
  activeNav,
  showMobileFilters,
  activePlatform,
  activeGenre,
  platforms,
  query,
  setActivePlatform,
  setActiveGenre,
  setQuery,
  sort,
  setSort,
}) {
  return (
    <>
    <header className="responsive-topbar">
      <a className="responsive-logo-slot" href="#inicio" aria-label="GameStation, inicio">
        {/* Coloca tu logo en public/images/logo-gamestation.png y descomenta esta imagen. */}
        <img src="/images/logo-gamestation.png" alt="GameStation" />
      </a>
      <nav className="responsive-nav" aria-label="Navegación móvil">
        <a href="#nosotros">Nosotros</a>
        <a href="#populares">Recomendados</a>
        <a href="#catalogo">Catálogo</a>
      </nav>
    </header>
    <aside className="sidebar" aria-label="Navegación principal">
      <a className="sidebar-brand" href="#inicio" aria-label="GameStation, inicio">
        {/* Coloca tu archivo en public/images/logo-gamestation.png y descomenta la imagen para mostrarlo. */}
        <img className="sidebar-logo" src="/images/logo-gamestation.png" alt="GameStation" />
      </a>
      <nav className="sidebar-nav">
        <a className={`sidebar-link ${activeNav === "nosotros" ? "active" : ""}`} href="#nosotros"><span className="sidebar-icon" aria-hidden="true">⌂</span><span>Nosotros</span></a>
        <a className={`sidebar-link ${activeNav === "populares" ? "active" : ""}`} href="#populares"><span className="sidebar-icon" aria-hidden="true">★</span><span>Juegos recomendados</span></a>
        <a className={`sidebar-link ${activeNav === "catalogo" ? "active" : ""}`} href="#catalogo"><span className="sidebar-icon" aria-hidden="true">▦</span><span>Catálogo</span></a>
      </nav>
      {activeNav === "catalogo" && <CatalogSidebarFilters
        activePlatform={activePlatform}
        activeGenre={activeGenre}
        platforms={platforms}
        query={query}
        setActivePlatform={setActivePlatform}
        setActiveGenre={setActiveGenre}
        setQuery={setQuery}
        sort={sort}
        setSort={setSort}
        showMobileFilters={showMobileFilters}
      />}
      <div className="sidebar-social-links" aria-label="Redes sociales">
        <a href="https://www.facebook.com/share/1GhnN3LmMg/?mibextid=wwXIfr" target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-8.2h2.8l.42-3.2H13.5V7.56c0-.93.26-1.56 1.6-1.56h1.72V3.14C16.52 3.05 15.53 3 14.38 3c-2.7 0-4.55 1.65-4.55 4.68V9.6H7v3.2h2.83V21h3.67Z"/></svg>
        </a>
        <a href="https://www.instagram.com/originalcoffee_obc?knvt=ZDNlZDc0MzIxNw==" target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5" fill="none" stroke="currentColor" strokeWidth="1.9"/><circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" strokeWidth="1.9"/><circle cx="17.7" cy="6.6" r="1.2" fill="currentColor"/></svg>
        </a>
      </div>
    </aside>
    </>
  );
}
