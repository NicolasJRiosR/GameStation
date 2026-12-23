import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameCard, GamePosterThumbnail } from "./components/games/index.js";

import { DEFAULT_POSTER_PALETTE, extractGamePalette } from "./lib/imagePalette.js";
import { safeImage, youtubeEmbedUrl } from "./lib/media.js";
import { fetchCatalogData, fetchCatalogPage } from "./services/games.service.js";

const ALL_PLATFORMS_LABEL = "Todas";
const GENRES = ["Todas", "Acción", "Aventura", "Deportes", "RPG", "Familia", "Carreras", "Disparos", "Lucha", "Estrategia"];

function platformLabel(platform) {
  return platform || "SIN CONSOLA ASIGNADA";
}

function getVisiblePages(totalPages, currentPage) {
  return [...new Set([1, currentPage - 1, currentPage, currentPage + 1, totalPages]
    .filter((page) => page >= 1 && page <= totalPages))].sort((a, b) => a - b);
}

function App() {
  const [activePlatform, setActivePlatform] = useState(ALL_PLATFORMS_LABEL);
  const [platforms, setPlatforms] = useState([]);
  const [activeGenre, setActiveGenre] = useState("Todas");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [sort, setSort] = useState("featured");
  const [currentPage, setCurrentPage] = useState(1);
  const [games, setGames] = useState([]);
  const [recommendedGames, setRecommendedGames] = useState([]);
  const [totalGames, setTotalGames] = useState(0);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [gamesLoading, setGamesLoading] = useState(true);
  const [catalogReady, setCatalogReady] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [gamesError, setGamesError] = useState("");
  const [activeGame, setActiveGame] = useState(null);
  const [detailsGame, setDetailsGame] = useState(null);
  const [activeNav, setActiveNav] = useState("nosotros");
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [posterPalette, setPosterPalette] = useState(DEFAULT_POSTER_PALETTE);
  const [showcaseVisible, setShowcaseVisible] = useState(false);
  const dialogRef = useRef(null);
  const lastManualSelectionRef = useRef(0);

  useEffect(() => {
    let active = true;
    async function loadCatalogMetadata() {
      try {
        const { platforms: loadedPlatforms, recommendedGames: loadedRecommended, totalGames: loadedTotal, platformError } = await fetchCatalogData();
        if (!active) return;
        setPlatforms(loadedPlatforms);
        setRecommendedGames(loadedRecommended);
        setTotalGames(loadedTotal);
        setCatalogReady(true);
        setActiveGame(loadedRecommended[0] || null);
        if (platformError) console.warn("GameStation: no se pudieron cargar las plataformas.", platformError);
      } catch (error) {
        console.error("GameStation: error cargando los datos del catálogo.", error);
        if (active) {
          setGamesError("No se pudo cargar la biblioteca. Comprueba tu conexión e inténtalo de nuevo.");
          setCatalogLoading(false);
        }
      } finally {
        if (active) setGamesLoading(false);
      }
    }
    loadCatalogMetadata();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activePlatform, activeGenre, query, sort]);

  const pageSize = 18;
  const visiblePage = currentPage;
  const paginatedGames = games;

  useEffect(() => {
    if (gamesLoading || !catalogReady) return undefined;
    let active = true;
    setCatalogLoading(true);
    setGamesError("");

    fetchCatalogPage({ activePlatform, activeGenre, query: debouncedQuery, sort, page: currentPage, pageSize })
      .then((result) => {
        if (!active) return;
        setGames(result.games);
        setFilteredTotal(result.totalCount);
        setTotalPages(result.totalPages);
        if (result.currentPage !== currentPage) setCurrentPage(result.currentPage);
      })
      .catch((error) => {
        console.error("GameStation: error consultando una página del catálogo.", error);
        if (active) setGamesError("No se pudo consultar esta página. Comprueba tu conexión e inténtalo de nuevo.");
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });

    return () => { active = false; };
  }, [gamesLoading, catalogReady, activePlatform, activeGenre, debouncedQuery, sort, currentPage]);

  useEffect(() => {
    document.title = "GameStation — Tu universo gamer";
    const yearElement = document.querySelector("#year");
    if (yearElement) yearElement.textContent = new Date().getFullYear();
  }, []);

  useEffect(() => {
    if (detailsGame && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
    if (!detailsGame && dialogRef.current?.open) dialogRef.current.close();
  }, [detailsGame]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    const handleClose = () => setDetailsGame(null);
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, []);

  useEffect(() => {
    const section = document.getElementById("populares");
    if (!section || !("IntersectionObserver" in window)) {
      setShowcaseVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setShowcaseVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "350px 0px" });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!showcaseVisible || recommendedGames.length < 2) return undefined;
    const rotation = window.setInterval(() => {
      // Tras una selección manual, respeta cinco segundos antes de continuar desde ese juego.
      if (Date.now() - lastManualSelectionRef.current < 5000) return;
      setActiveGame((currentGame) => {
        const currentIndex = recommendedGames.findIndex((game) => game.id === currentGame?.id);
        return recommendedGames[(currentIndex + 1 + recommendedGames.length) % recommendedGames.length];
      });
    }, 5000);
    return () => window.clearInterval(rotation);
  }, [showcaseVisible, recommendedGames]);

  useEffect(() => {
    if (!showcaseVisible || !activeGame) return undefined;
    let current = true;
    setPosterPalette(DEFAULT_POSTER_PALETTE);

    extractGamePalette(activeGame).then((palette) => {
      if (current) setPosterPalette(palette);
    }).catch(() => {
      if (current) setPosterPalette(DEFAULT_POSTER_PALETTE);
    });

    return () => { current = false; };
  }, [showcaseVisible, activeGame?.id, activeGame?.coverImage, activeGame?.backdrop]);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActiveNav(visible.target.id);
    }, { rootMargin: "-25% 0px -60% 0px", threshold: [0, 0.2, 0.5] });
    ["nosotros", "populares", "catalogo"].forEach((id) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const targets = document.querySelectorAll(".intro, .game-showcase, .catalog-section");
    targets.forEach((target) => {
      if (target.classList.contains("catalog-section")) {
        target.classList.add("is-visible");
      } else {
        target.classList.add("scroll-reveal");
      }
    });
    if (!("IntersectionObserver" in window)) {
      targets.forEach((target) => target.classList.add("is-visible"));
      return undefined;
    }
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -7% 0px" });
    targets.forEach((target) => revealObserver.observe(target));
    return () => revealObserver.disconnect();
  }, []);


  useEffect(() => {
    if (activeNav !== "catalogo") setShowMobileFilters(false);
    document.body.classList.toggle("catalog-mode", activeNav === "catalogo");
    return () => document.body.classList.remove("catalog-mode");
  }, [activeNav]);

  const selectGame = useCallback((game, openDetails = false) => {
    if (openDetails) {
      setDetailsGame(game);
      return;
    }
    lastManualSelectionRef.current = Date.now();
    setActiveGame(game);
  }, []);

  const handleOpenDetails = useCallback((game) => selectGame(game, true), [selectGame]);

  const featuredImage = safeImage(activeGame?.backdrop || activeGame?.coverImage);

  return <>
    <div className="ambient ambient-one" aria-hidden="true" />
    <div className="ambient ambient-two" aria-hidden="true" />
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
      {activeNav === "catalogo" && <div className={`sidebar-catalog-filters ${showMobileFilters ? "is-open" : ""}`} aria-label="Filtros del catálogo">
        <div className="sidebar-filter-heading"><span>EXPLORAR</span><strong>Filtros</strong></div>
        <label className="sidebar-search"><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar videojuegos…" aria-label="Buscar videojuegos" /></label>
        <label className="sidebar-filter-label">PLATAFORMA<select value={activePlatform} onChange={(event) => setActivePlatform(event.target.value)}>{[{ name: ALL_PLATFORMS_LABEL, slug: "todas" }, ...platforms].map((platform) => <option key={platform.slug} value={platform.name}>{platform.name}</option>)}</select></label>
        <label className="sidebar-filter-label">GÉNERO<select value={activeGenre} onChange={(event) => setActiveGenre(event.target.value)}>{GENRES.map((genre) => <option key={genre} value={genre}>{genre === "Todas" ? "Todos los géneros" : genre}</option>)}</select></label>
        <label className="sidebar-filter-label">ORDENAR<select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Destacados</option><option value="az">Nombre: A–Z</option></select></label>
        <button className="sidebar-clear-filters" type="button" onClick={() => { setActivePlatform("Todas"); setActiveGenre("Todas"); setQuery(""); setSort("featured"); }}>Limpiar filtros</button>
      </div>}
      <div className="sidebar-social-links" aria-label="Redes sociales">
        <a href="https://www.facebook.com/share/1GhnN3LmMg/?mibextid=wwXIfr" target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-8.2h2.8l.42-3.2H13.5V7.56c0-.93.26-1.56 1.6-1.56h1.72V3.14C16.52 3.05 15.53 3 14.38 3c-2.7 0-4.55 1.65-4.55 4.68V9.6H7v3.2h2.83V21h3.67Z"/></svg>
        </a>
        <a href="https://www.instagram.com/originalcoffee_obc?knvt=ZDNlZDc0MzIxNw==" target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5" fill="none" stroke="currentColor" strokeWidth="1.9"/><circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" strokeWidth="1.9"/><circle cx="17.7" cy="6.6" r="1.2" fill="currentColor"/></svg>
        </a>
      </div>
    </aside>

    <main id="inicio">
      <div className="about-experience" id="nosotros">
      <section className="intro" aria-labelledby="intro-title">
        <div className="intro-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> TU UNIVERSO GAMER</div>
          <h1 id="intro-title">Juega. Explora.<br /><span>Vive la experiencia.</span></h1>
          <p>En GameStation reunimos videojuegos para cada estilo de jugador. Explora nuestra biblioteca, descubre nuevas aventuras y encuentra tu próxima partida.</p>
          <div className="intro-actions">
            <a className="button button-primary" href="#catalogo">Explorar catálogo <span aria-hidden="true">↗</span></a>
            <a className="text-link" href="#comunidad">Agenda tu cita <span aria-hidden="true">↓</span></a>
          </div>
          <div className="mobile-intro-social" aria-label="Conócenos más en redes sociales">
            <span>Conócenos más</span>
            <a href="https://www.facebook.com/share/1GhnN3LmMg/?mibextid=wwXIfr" target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-8.2h2.8l.42-3.2H13.5V7.56c0-.93.26-1.56 1.6-1.56h1.72V3.14C16.52 3.05 15.53 3 14.38 3c-2.7 0-4.55 1.65-4.55 4.68V9.6H7v3.2h2.83V21h3.67Z"/></svg>
            </a>
            <a href="https://www.instagram.com/originalcoffee_obc?knvt=ZDNlZDc0MzIxNw==" target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5" fill="none" stroke="currentColor" strokeWidth="1.9"/><circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" strokeWidth="1.9"/><circle cx="17.7" cy="6.6" r="1.2" fill="currentColor"/></svg>
            </a>
          </div>
        </div>
        <div className="intro-visual" aria-hidden="true">
          <div className="orbit orbit-a" /><div className="orbit orbit-b" />
          <div className="visual-core"><span className="core-g">G</span><span className="core-ring" /></div>
          <span className="float-chip chip-one">PLAY YOUR WAY</span><span className="float-chip chip-two">GS / 01</span>
          <span className="visual-cross cross-one">＋</span><span className="visual-cross cross-two">✳</span>
        </div>
        <div className="intro-bottom"><span>DESCUBRE TU SIGUIENTE NIVEL</span><span className="scroll-cue">SCROLL <i /></span></div>
      </section>


      </div>

      <section className="featured-section game-showcase" id="populares" aria-label="Juegos recomendados" style={{ "--poster-accent": posterPalette.accent, "--poster-secondary": posterPalette.secondary, "--poster-base": posterPalette.base, "--poster-ink": posterPalette.ink }}>
        <div
          className={`game-poster ${activeGame?.titleStyle === "serif" ? "title-serif" : ""}`}
          key={activeGame?.id || "empty-game-poster"}
        >
          <div className="game-poster-background" aria-hidden="true">
            {featuredImage && <img src={featuredImage} alt="" loading="eager" decoding="async" fetchPriority="high" />}
          </div>
          <div className="game-poster-wash" aria-hidden="true" />
          <div className="game-poster-halo" aria-hidden="true" />
          <div className="game-poster-art">
            {safeImage(activeGame?.coverImage || activeGame?.backdrop)
              ? <img src={activeGame.coverImage || activeGame.backdrop} alt={activeGame?.title || ""} loading="eager" decoding="async" fetchPriority="high" />
              : <span className="game-poster-art-placeholder" aria-hidden="true" />}
          </div>
          {activeGame ? <div className="game-poster-content">
            <span className="game-poster-kicker">{activeGame.tag || activeGame.genre || "GAMESTATION SELECT"}</span>
            <span className="game-poster-watermark" aria-hidden="true">{activeGame.displayTitle || activeGame.title}</span>
            <h2>{activeGame.displayTitle || activeGame.title}</h2>
            {activeGame.description && <p>{activeGame.description}</p>}
            <div className="game-poster-facts">
              {[platformLabel(activeGame.platform), activeGame.genre].filter(Boolean).map((fact) => <span key={fact}>{fact}</span>)}
            </div>
            <button className="game-poster-button" type="button" onClick={() => setDetailsGame(activeGame)}>
              Ver juego <span aria-hidden="true">↗</span>
            </button>
          </div> : <div className="game-poster-content">
            <span className="game-poster-kicker">GAMESTATION SELECT</span>
            <h2>Próximamente, tus destacados</h2>
            <p>Estamos preparando una selección especial. Los juegos aparecerán aquí cuando los marques manualmente como recomendados.</p>
          </div>}
          {activeGame && <span className="game-poster-index">{String(recommendedGames.findIndex((game) => game.id === activeGame.id) + 1).padStart(2, "0")} / {String(recommendedGames.length).padStart(2, "0")}</span>}
        </div>
        {recommendedGames.length > 0 && <div className="game-poster-selector">
          <div className="game-poster-thumbnails" aria-label="Seleccionar juego recomendado">
            {recommendedGames.map((game) => <GamePosterThumbnail
              key={game.id}
              game={game}
              selected={activeGame?.id === game.id}
              onSelect={selectGame}
            />)}
          </div>
        </div>}
      </section>

      <section className="catalog-section" id="catalogo" aria-labelledby="catalog-title">
        <div className="section-heading catalog-heading"><div><span className="eyebrow">ENCUENTRA TU PARTIDA</span><h2 id="catalog-title">Explora el catálogo</h2><p className="section-description">Una biblioteca para cada tipo de jugador.</p></div><div className="catalog-total"><strong>{totalGames}</strong><span>JUEGOS<br />EN BIBLIOTECA</span></div></div>
        <div className="mobile-catalog-filters" aria-label="Filtros del catálogo">
          <label className="mobile-catalog-search"><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar videojuegos…" aria-label="Buscar videojuegos" /></label>
          <label>Plataforma<select value={activePlatform} onChange={(event) => setActivePlatform(event.target.value)}>{[{ name: ALL_PLATFORMS_LABEL, slug: "todas" }, ...platforms].map((platform) => <option key={platform.slug} value={platform.name}>{platform.name}</option>)}</select></label>
          <label>Género<select value={activeGenre} onChange={(event) => setActiveGenre(event.target.value)}>{GENRES.map((genre) => <option key={genre} value={genre}>{genre === "Todas" ? "Todos los géneros" : genre}</option>)}</select></label>
          <label>Ordenar<select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Destacados</option><option value="az">Nombre: A–Z</option></select></label>
          <button type="button" onClick={() => { setActivePlatform("Todas"); setActiveGenre("Todas"); setQuery(""); setSort("featured"); }}>Limpiar filtros</button>
        </div>
        <div className="catalog-status"><span>{filteredTotal} {filteredTotal === 1 ? "JUEGO ENCONTRADO" : "JUEGOS ENCONTRADOS"}</span><span className="status-line" /><span>GAMESTATION LIBRARY</span></div>
        {gamesLoading || catalogLoading
          ? <div className="grid"><div className="empty"><strong>Cargando videojuegos…</strong><p>Estamos consultando la biblioteca de GameStation.</p></div></div>
          : gamesError
            ? <div className="grid"><div className="empty"><strong>No se pudo cargar la biblioteca</strong><p>{gamesError}</p></div></div>
            : totalGames === 0
              ? <div className="grid"><div className="empty"><strong>La biblioteca está vacía</strong><p>Agrega videojuegos desde tu base de datos de Supabase para mostrarlos aquí.</p></div></div>
          : filteredTotal === 0
            ? <div className="grid"><div className="empty"><strong>No encontramos videojuegos</strong><p>Prueba con otra búsqueda o cambia los filtros seleccionados.</p></div></div>
            : <>
              <div className="grid">{paginatedGames.map((game) => <GameCard key={game.id} game={game} onSelect={handleOpenDetails} selected={activeGame?.id === game.id} />)}</div>
              {totalPages > 1 && <nav className="catalog-pagination" aria-label="Paginación del catálogo">
                <button type="button" className="page-arrow" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={visiblePage === 1}>← <span>Anterior</span></button>
                <div className="page-numbers">{getVisiblePages(totalPages, visiblePage).map((page, index, pages) => <React.Fragment key={page}>{index > 0 && page - pages[index - 1] > 1 && <span className="page-ellipsis" aria-hidden="true">…</span>}<button type="button" className={visiblePage === page ? "current" : ""} onClick={() => setCurrentPage(page)} aria-current={visiblePage === page ? "page" : undefined}>{page}</button></React.Fragment>)}</div>
                <button type="button" className="page-arrow" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={visiblePage === totalPages}><span>Siguiente</span> →</button>
              </nav>}
              <div className="catalog-page-caption">Mostrando {Math.min((visiblePage - 1) * pageSize + 1, filteredTotal)}–{Math.min(visiblePage * pageSize, filteredTotal)} de {filteredTotal} juegos</div>
            </>}      </section>


      <footer className="footer"><a className="brand footer-brand" href="#inicio" aria-label="GameStation, inicio"><img className="footer-logo" src="/images/logo-gamestation.png" alt="GameStation" /></a><span>© <span id="year" /> GAMESTATION · TODOS LOS DERECHOS RESERVADOS</span><a href="#inicio" className="back-top">VOLVER ARRIBA ↑</a></footer>
    </main>

    <dialog className="game-dialog" ref={dialogRef} onClick={(event) => { if (event.target === dialogRef.current) setDetailsGame(null); }}>
      <button className="dialog-close" type="button" aria-label="Cerrar detalles" onClick={() => setDetailsGame(null)}>×</button>
      {detailsGame && <>
        <div className="dialog-art">{safeImage(detailsGame.backdrop || detailsGame.coverImage) && <img src={detailsGame.backdrop || detailsGame.coverImage} alt={detailsGame.title} />}<div className="dialog-art-shade" /></div>
        <div className="dialog-content"><span className="eyebrow">DETALLES DEL JUEGO</span><h2>{detailsGame.title}</h2><p className="dialog-description">{detailsGame.description || "No hay una descripción disponible para este videojuego todavía."}</p><div className="dialog-facts">{[detailsGame.studio, detailsGame.platform, detailsGame.genre, detailsGame.status].filter(Boolean).map((fact) => <span className="meta-pill" key={fact}>{fact}</span>)}</div>{youtubeEmbedUrl(detailsGame.video_url) && <div className="dialog-video"><iframe src={youtubeEmbedUrl(detailsGame.video_url)} title={`Gameplay de ${detailsGame.title}`} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>}<div className="dialog-gallery">{(Array.isArray(detailsGame.gallery) ? detailsGame.gallery : []).filter(safeImage).slice(0, 8).map((src) => <img key={src} src={src} alt={`Gameplay de ${detailsGame.title}`} loading="lazy" />)}</div></div>
      </>}
    </dialog>
  </>;
}

export default App;
