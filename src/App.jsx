import React, { useEffect, useMemo, useRef, useState } from "react";
import games from "./data/games.js";

const PLATFORMS = ["Todas", "PlayStation 5", "Xbox Series X|S", "Nintendo Switch"];
const GENRES = ["Todas", "Acción", "Aventura", "Deportes", "RPG", "Familia", "Carreras", "Disparos", "Estrategia"];
const SOCIALS = [
  ["Instagram", "instagram", "https://www.instagram.com/"],
  ["TikTok", "tiktok", "https://www.tiktok.com/"],
  ["YouTube", "youtube", "https://www.youtube.com/"],
  ["Discord", "discord", "https://discord.com/"],
];

function safeImage(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const url = value.trim();
  return /^(https?:\/\/|\/|\.\/)/i.test(url) ? url : "";
}

const GAME_ACCENTS = {
  Acción: "#d94345",
  Aventura: "#d69b42",
  Deportes: "#78a94a",
  RPG: "#9374d7",
  Familia: "#4e9ec3",
  Carreras: "#e2763f",
  Disparos: "#b93e3e",
  Estrategia: "#a99a60",
};
function gameAccent(game) {
  const custom = game?.accentColor || game?.themeColor;
  if (typeof custom === "string" && /^#[0-9a-f]{3,8}$/i.test(custom)) return custom;
  return GAME_ACCENTS[game?.genre] || "#d94345";
}

function platformLabel(platform) {
  if (platform === "PlayStation 5") return "PS5";
  if (platform === "Xbox Series X|S") return "XBOX";
  if (platform === "Nintendo Switch") return "SWITCH";
  return platform || "MULTIPLATAFORMA";
}

function Brand({ large = false }) {
  return <span className={large ? "brandmark large" : "brandmark"} aria-hidden="true"><span>G</span><i /></span>;
}

function GameCover({ game, className = "" }) {
  const [failed, setFailed] = useState(false);
  const source = safeImage(game.coverImage);
  return <div className={className || "game-cover"}>
    {source && !failed
      ? <img src={source} alt={game.title} loading="lazy" onError={() => setFailed(true)} />
      : <span className="cover-placeholder" aria-hidden="true">GS</span>}
    {game.tag && <span className="tag">{game.tag}</span>}
  </div>;
}

function GameCard({ game, onSelect, selected = false }) {
  return <button className={`game-card ${selected ? "is-selected" : ""}`} type="button"
    onClick={() => onSelect(game)} aria-label={`Seleccionar ${game.title}`}>
    <GameCover game={game} />
    <div className="game-card-body">
      <h4>{game.title}</h4>
      <p>{game.studio || "GameStation"}</p>
      <div className="game-card-meta"><span>{platformLabel(game.platform)}</span><span className="game-genre">{game.genre || "Videojuego"}</span></div>
    </div>
  </button>;
}

function App() {
  const [activePlatform, setActivePlatform] = useState("Todas");
  const [activeGenre, setActiveGenre] = useState("Todas");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("featured");
  const [activeGame, setActiveGame] = useState(games[0] || null);
  const [detailsGame, setDetailsGame] = useState(null);
  const [activeNav, setActiveNav] = useState("nosotros");
  const dialogRef = useRef(null);
  const railRef = useRef(null);

  const filteredGames = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("es");
    let result = games.filter((game) => {
      const platformMatch = activePlatform === "Todas" || game.platform === activePlatform;
      const genreMatch = activeGenre === "Todas" || game.genre === activeGenre;
      const searchable = [game.title, game.studio, game.genre, game.platform, game.description]
        .filter(Boolean).join(" ").toLocaleLowerCase("es");
      return platformMatch && genreMatch && searchable.includes(normalized);
    });
    if (sort === "az") result = [...result].sort((a, b) => a.title.localeCompare(b.title, "es"));
    return result;
  }, [activePlatform, activeGenre, query, sort]);

  const groupedGames = useMemo(() => {
    if (query.trim() || activeGenre !== "Todas" || activePlatform !== "Todas") return [];
    const groups = new Map();
    filteredGames.forEach((game) => {
      const genre = game.genre || "Otros";
      if (!groups.has(genre)) groups.set(genre, []);
      groups.get(genre).push(game);
    });
    return [...groups.entries()];
  }, [filteredGames, query, activeGenre, activePlatform]);

  useEffect(() => {
    document.title = "GameStation — Tu universo gamer";
    document.querySelector("#year").textContent = new Date().getFullYear();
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

  function selectGame(game, openDetails = false) {
    setActiveGame(game);
    if (openDetails) setDetailsGame(game);
  }

  function scrollRail(direction) {
    railRef.current?.scrollBy({ left: direction * 280, behavior: "smooth" });
  }

  const featuredImage = safeImage(activeGame?.backdrop || activeGame?.coverImage);

  return <>
    <div className="ambient ambient-one" aria-hidden="true" />
    <div className="ambient ambient-two" aria-hidden="true" />
    <aside className="sidebar" aria-label="Navegación principal">
      <a className="sidebar-brand" href="#inicio" aria-label="GameStation, inicio"><Brand /></a>
      <nav className="sidebar-nav">
        <a className={`sidebar-link ${activeNav === "nosotros" ? "active" : ""}`} href="#nosotros"><span className="sidebar-icon" aria-hidden="true">⌂</span><span>Nosotros</span></a>
        <a className={`sidebar-link ${activeNav === "populares" ? "active" : ""}`} href="#populares"><span className="sidebar-icon" aria-hidden="true">★</span><span>Juegos recomendados</span></a>
        <a className={`sidebar-link ${activeNav === "catalogo" ? "active" : ""}`} href="#catalogo"><span className="sidebar-icon" aria-hidden="true">▦</span><span>Catálogo</span></a>
      </nav>
      <a className="sidebar-bottom" href="#nosotros" aria-label="Ir a Nosotros">◎</a>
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
            <a className="text-link" href="#comunidad">Conoce GameStation <span aria-hidden="true">↓</span></a>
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

      <section className="featured-section game-showcase" id="populares" aria-label="Juegos recomendados">
        <div
          className={`game-poster ${activeGame?.titleStyle === "serif" ? "title-serif" : ""}`}
          style={{ "--poster-accent": gameAccent(activeGame), "--poster-ink": activeGame?.textColor || "#fff" }}
          key={activeGame?.id || "empty-game-poster"}
        >
          <div className="game-poster-background" aria-hidden="true">
            {featuredImage && <img src={featuredImage} alt="" />}
          </div>
          <div className="game-poster-wash" aria-hidden="true" />
          <div className="game-poster-halo" aria-hidden="true" />
          <div className="game-poster-art">
            {safeImage(activeGame?.coverImage || activeGame?.backdrop)
              ? <img src={activeGame.coverImage || activeGame.backdrop} alt={activeGame?.title || ""} />
              : <span className="game-poster-art-placeholder" aria-hidden="true" />}
          </div>
          {activeGame && <div className="game-poster-content">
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
          </div>}
          {activeGame && <span className="game-poster-index">{String(games.indexOf(activeGame) + 1).padStart(2, "0")} / {String(games.length).padStart(2, "0")}</span>}
        </div>
        {games.length > 0 && <div className="game-poster-selector">
          <div className="game-poster-thumbnails" ref={railRef} aria-label="Seleccionar juego recomendado">
            {games.slice(0, 10).map((game) => <button
              className={`game-poster-thumb ${activeGame?.id === game.id ? "selected" : ""}`}
              key={game.id}
              type="button"
              onClick={() => selectGame(game)}
              aria-label={`Mostrar ${game.title}`}
              aria-pressed={activeGame?.id === game.id}
              style={{ "--thumb-accent": gameAccent(game) }}
            >
              {safeImage(game.coverImage || game.backdrop)
                ? <img src={game.coverImage || game.backdrop} alt="" loading="lazy" />
                : <span aria-hidden="true" />}
            </button>)}
          </div>
          {games.length > 5 && <div className="game-poster-arrows">
            <button type="button" onClick={() => scrollRail(-1)} aria-label="Juegos anteriores">←</button>
            <button type="button" onClick={() => scrollRail(1)} aria-label="Juegos siguientes">→</button>
          </div>}
        </div>}
      </section>

      <section className="catalog-section" id="catalogo" aria-labelledby="catalog-title">
        <div className="section-heading catalog-heading"><div><span className="eyebrow">ENCUENTRA TU PARTIDA</span><h2 id="catalog-title">Explora el catálogo</h2><p className="section-description">Una biblioteca para cada tipo de jugador.</p></div><div className="catalog-total"><strong>{games.length}</strong><span>JUEGOS<br />EN BIBLIOTECA</span></div></div>
        <div className="filter-panel">
          <label className="search-field"><span className="search-icon" aria-hidden="true">⌕</span><span className="sr-only">Buscar videojuegos</span><input className="search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar juego, estudio o género…" /></label>
          <div className="platform-filters" role="group" aria-label="Filtrar por plataforma">
            {PLATFORMS.map((platform) => <button className={`platform ${activePlatform === platform ? "active" : ""}`} type="button" key={platform} onClick={() => setActivePlatform(platform)} aria-pressed={activePlatform === platform}>
              {platform === "PlayStation 5" && <img src="https://cdn.simpleicons.org/playstation/ffffff" alt="" loading="lazy" />}
              {platform === "Xbox Series X|S" && <img src="https://cdn.simpleicons.org/xbox/ffffff" alt="" loading="lazy" />}
              {platform === "Nintendo Switch" && <img src="https://cdn.simpleicons.org/nintendo/ffffff" alt="" loading="lazy" />}
              {platform === "Todas" ? "Todas" : platform === "PlayStation 5" ? "PS5" : platform === "Xbox Series X|S" ? "Xbox" : "Switch"}
            </button>)}
          </div>
          <label className="select-wrap"><span className="sr-only">Filtrar por género</span><select value={activeGenre} onChange={(event) => setActiveGenre(event.target.value)}>{GENRES.map((genre) => <option key={genre} value={genre}>{genre === "Todas" ? "Todos los géneros" : genre}</option>)}</select></label>
          <label className="select-wrap sort-wrap"><span className="sr-only">Ordenar videojuegos</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Destacados</option><option value="az">Nombre: A–Z</option></select></label>
        </div>
        <div className="catalog-status"><span>{filteredGames.length} {filteredGames.length === 1 ? "JUEGO ENCONTRADO" : "JUEGOS ENCONTRADOS"}</span><span className="status-line" /><span>GAMESTATION LIBRARY</span></div>
        {games.length === 0
          ? <div className="grid"><div className="empty"><strong>La biblioteca se está preparando</strong><p>Cuando agregues videojuegos en src/data/games.js, aparecerán aquí organizados por género, con sus carátulas y detalles.</p></div></div>
          : filteredGames.length === 0
            ? <div className="grid"><div className="empty"><strong>No encontramos videojuegos</strong><p>Prueba con otra búsqueda o cambia los filtros seleccionados.</p></div></div>
            : groupedGames.length
              ? <div className="category-rows">{groupedGames.map(([genre, items]) => <section className="category-row" key={genre}><div className="category-row-head"><h3>{genre}</h3><span>{items.length} {items.length === 1 ? "JUEGO" : "JUEGOS"}</span></div><div className="category-track">{items.map((game) => <GameCard key={game.id} game={game} onSelect={(item) => selectGame(item, true)} selected={activeGame?.id === game.id} />)}</div></section>)}</div>
              : <div className="grid">{filteredGames.map((game) => <GameCard key={game.id} game={game} onSelect={(item) => selectGame(item, true)} selected={activeGame?.id === game.id} />)}</div>}
      </section>


      <footer className="footer"><a className="brand footer-brand" href="#inicio"><Brand /><span className="brand-name">GAME<span>STATION</span></span></a><span>© <span id="year" /> GAMESTATION · TODOS LOS DERECHOS RESERVADOS</span><a href="#inicio" className="back-top">VOLVER ARRIBA ↑</a></footer>
    </main>

    <dialog className="game-dialog" ref={dialogRef} onClick={(event) => { if (event.target === dialogRef.current) setDetailsGame(null); }}>
      <button className="dialog-close" type="button" aria-label="Cerrar detalles" onClick={() => setDetailsGame(null)}>×</button>
      {detailsGame && <>
        <div className="dialog-art">{safeImage(detailsGame.backdrop || detailsGame.coverImage) && <img src={detailsGame.backdrop || detailsGame.coverImage} alt={detailsGame.title} />}<div className="dialog-art-shade" /></div>
        <div className="dialog-content"><span className="eyebrow">DETALLES DEL JUEGO</span><h2>{detailsGame.title}</h2><p className="dialog-description">{detailsGame.description || "No hay una descripción disponible para este videojuego todavía."}</p><div className="dialog-facts">{[detailsGame.studio, detailsGame.platform, detailsGame.genre, detailsGame.status].filter(Boolean).map((fact) => <span className="meta-pill" key={fact}>{fact}</span>)}</div><div className="dialog-gallery">{[detailsGame.backdrop, ...(Array.isArray(detailsGame.gallery) ? detailsGame.gallery : [])].filter(safeImage).slice(0, 3).map((src) => <img key={src} src={src} alt={`Imagen de ${detailsGame.title}`} loading="lazy" />)}</div></div>
      </>}
    </dialog>
  </>;
}

export default App;
