import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./lib/supabase.js";

const ALL_PLATFORMS_LABEL = "Todas";
const GENRES = ["Todas", "Acción", "Aventura", "Deportes", "RPG", "Familia", "Carreras", "Disparos", "Lucha", "Estrategia"];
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

const DEFAULT_POSTER_PALETTE = {
  accent: "#777777",
  secondary: "#454545",
  base: "#242424",
  ink: "#ffffff",
};

const imagePaletteCache = new Map();

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  let saturation = 0;
  const lightness = (max + min) / 2;
  if (delta !== 0) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1));
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  return [(h + 360) % 360, saturation, lightness];
}

function toHex(color) {
  return "#" + [color.r, color.g, color.b].map((value) =>
    Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, "0")
  ).join("");
}

function mixRgb(a, b, amount) {
  return {
    r: a.r * (1 - amount) + b.r * amount,
    g: a.g * (1 - amount) + b.g * amount,
    b: a.b * (1 - amount) + b.b * amount,
  };
}

function extractImagePalette(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => {
      try {
        const size = 56;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Canvas no disponible");
        context.drawImage(image, 0, 0, size, size);
        const pixels = context.getImageData(0, 0, size, size).data;
        const buckets = new Map();
        let rightR = 0, rightG = 0, rightB = 0, rightCount = 0;

        for (let y = 0; y < size; y += 2) {
          for (let x = 0; x < size; x += 2) {
            const index = (y * size + x) * 4;
            if (pixels[index + 3] < 180) continue;
            const r = pixels[index], g = pixels[index + 1], b = pixels[index + 2];
            if (x >= size * 0.52) {
              rightR += r; rightG += g; rightB += b; rightCount += 1;
            }
            const [h, saturation, lightness] = rgbToHsl(r, g, b);
            if (saturation < 0.16 || lightness < 0.12 || lightness > 0.9) continue;
            const id = Math.floor(h / 18);
            const weight = 0.35 + saturation * 1.4;
            const bucket = buckets.get(id) || { r: 0, g: 0, b: 0, weight: 0, score: 0 };
            bucket.r += r * weight;
            bucket.g += g * weight;
            bucket.b += b * weight;
            bucket.weight += weight;
            bucket.score += weight * (0.6 + saturation);
            buckets.set(id, bucket);
          }
        }

        const ranked = [...buckets.values()].sort((a, b) => b.score - a.score);
        const rightAverage = rightCount
          ? { r: rightR / rightCount, g: rightG / rightCount, b: rightB / rightCount }
          : { r: 36, g: 36, b: 36 };
        const dominant = ranked[0];
        const second = ranked[1];
        const accent = dominant
          ? { r: dominant.r / dominant.weight, g: dominant.g / dominant.weight, b: dominant.b / dominant.weight }
          : rightAverage;
        const secondary = second
          ? { r: second.r / second.weight, g: second.g / second.weight, b: second.b / second.weight }
          : mixRgb(accent, { r: 255, g: 255, b: 255 }, 0.24);
        const luminance = (0.2126 * rightAverage.r + 0.7152 * rightAverage.g + 0.0722 * rightAverage.b) / 255;
        const base = mixRgb(rightAverage, accent, 0.16);
        resolve({
          accent: toHex(accent),
          secondary: toHex(secondary),
          base: toHex(base),
          ink: luminance > 0.58 ? "#111111" : "#ffffff",
        });
      } catch (error) {
        reject(error);
      }
    };
    image.onerror = () => {
      reject(new Error("No se pudo cargar la imagen local para analizar sus colores"));
    };
    image.src = source;
  });
}

async function extractGamePalette(game) {
  const sources = [...new Set([safeImage(game?.coverImage), safeImage(game?.backdrop)].filter(Boolean))];
  for (const source of sources) {
    try {
      let request = imagePaletteCache.get(source);
      if (!request) {
        request = extractImagePalette(source);
        imagePaletteCache.set(source, request);
      }
      return await request;
    } catch (error) {
      imagePaletteCache.delete(source);
      // Si la portada no permite lectura CORS, prueba el fondo.
    }
  }
  throw new Error("No se encontró una imagen local válida para analizar sus colores.");
}

function youtubeEmbedUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    let id = "";
    if (url.hostname === "youtu.be") id = url.pathname.slice(1);
    else if (url.hostname.endsWith("youtube.com")) {
      if (url.pathname === "/watch") id = url.searchParams.get("v") || "";
      else if (url.pathname.startsWith("/embed/") || url.pathname.startsWith("/shorts/")) id = url.pathname.split("/")[2] || "";
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : "";
  } catch {
    return "";
  }
}

function platformLabel(platform) {
  return platform || "SIN CONSOLA ASIGNADA";
}

function Brand({ large = false }) {
  return <span className={large ? "brandmark large" : "brandmark"} aria-hidden="true"><span>G</span><i /></span>;
}

const GameCover = memo(function GameCover({ game, className = "" }) {
  const [failed, setFailed] = useState(false);
  const isWiiU = (game.platforms || []).some((platform) => platform.name.toLowerCase().includes("wii u"));
  const source = safeImage(game.coverImage || game.backdrop);
  return <div className={className || "game-cover"}>
    {source && !failed
      ? <img src={source} alt={game.title} loading="lazy" decoding="async" fetchPriority="low" onError={() => setFailed(true)} />
      : <span className="cover-placeholder" aria-hidden="true">GS</span>}
    {game.tag && <span className="tag">{game.tag}</span>}
  </div>;
});

const GamePosterThumbnail = memo(function GamePosterThumbnail({ game, selected, onSelect }) {
  const source = safeImage(game.coverImage || game.backdrop);
  return <button
    className={"game-poster-thumb" + (selected ? " selected" : "")}
    type="button"
    onClick={() => onSelect(game)}
    onMouseEnter={() => onSelect(game)}
    onFocus={() => onSelect(game)}
    aria-label={"Mostrar " + game.title}
    aria-pressed={selected}
  >
    {source ? <img src={source} alt="" loading="lazy" decoding="async" fetchPriority="low" /> : <span aria-hidden="true" />}
  </button>;
});

const GameCard = memo(function GameCard({ game, onSelect, selected = false }) {
  const platformNames = (game.platforms || []).map((platform) => platform.name);
  const isRetroVertical = platformNames.some((name) => ["Nintendo 64", "Nintendo GameCube", "Super Nintendo"].includes(name));
  const isWiiU = platformNames.some((name) => name.toLowerCase().includes("wii u"));
  const isPS2 = platformNames.some((name) => name.toLowerCase().includes("playstation 2") || name.toLowerCase() === "ps2");
  const isPS5 = platformNames.some((name) => name.toLowerCase().includes("playstation 5") || name.toLowerCase() === "ps5");
  const isSwitch = platformNames.some((name) => name === "Nintendo Switch" || name === "Nintendo Switch 2");
  const isXbox360 = platformNames.some((name) => name === "Xbox 360");
  const isXboxOne = platformNames.some((name) => name === "Xbox One");
  const isDonkeyKongCountrySNES = game.title === "Donkey Kong Country" && platformNames.includes("Super Nintendo");
  return <button className={`game-card ${isRetroVertical ? "game-card-vertical" : "game-card-horizontal"} ${isDonkeyKongCountrySNES ? "game-card-dkc-snes" : ""} ${isWiiU ? "game-card-wiiu" : ""} ${isPS2 ? "game-card-ps2" : ""} ${isPS5 ? "game-card-ps5" : ""} ${isSwitch ? "game-card-switch" : ""} ${isXbox360 ? "game-card-xbox360" : ""} ${isXboxOne ? "game-card-xboxone" : ""} ${selected ? "is-selected" : ""}`} type="button"
    onClick={() => onSelect(game)} aria-label={`Seleccionar ${game.title}`}>
    <GameCover game={game} />
    <div className="game-card-body">
      <h4>{game.title}</h4>
      <p>{game.studio || "GameStation"}</p>
      <div className="game-card-meta"><span>{platformLabel(game.platform)}</span><span className="game-genre">{game.genre || "Videojuego"}</span></div>
    </div>
  </button>;
});

function App() {
  const [activePlatform, setActivePlatform] = useState(ALL_PLATFORMS_LABEL);
  const [platforms, setPlatforms] = useState([]);
  const [activeGenre, setActiveGenre] = useState("Todas");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("featured");
  const [currentPage, setCurrentPage] = useState(1);
  const [games, setGames] = useState([]);
  const [gamesLoading, setGamesLoading] = useState(true);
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

    async function loadGames() {
      const [gamesResult, platformsResult] = await Promise.all([
        supabase
          .from("games")
          .select("id, title, display_title, studio, platform, genre, status, tag, description, cover_image, backdrop, gallery, video_url, is_recommended, game_platforms(platforms(id, name, slug))")
          .order("title", { ascending: true }),
        supabase.from("platforms").select("id, name, slug").order("name", { ascending: true }),
      ]);

      if (!active) return;
      if (gamesResult.error || platformsResult.error) {
        setGamesError(gamesResult.error?.message || platformsResult.error?.message || "No se pudieron cargar los datos.");
      } else {
        const data = gamesResult.data;
        setPlatforms(platformsResult.data || []);
        const loadedGames = (data || []).map((game) => {
          const assignedPlatforms = (game.game_platforms || [])
            .map((relation) => relation.platforms)
            .filter(Boolean);
          return {
            ...game,
            platforms: assignedPlatforms,
            platform: assignedPlatforms.map((platform) => platform.name).join(", "),
            displayTitle: game.display_title || game.title,
            coverImage: game.cover_image || "",
            backdrop: game.backdrop || game.cover_image || "",
            gallery: game.gallery || [],
          };
        });
        setGames(loadedGames);
        setActiveGame(loadedGames.find((game) => game.is_recommended) || null);
      }
      setGamesLoading(false);
    }

    loadGames();
    return () => { active = false; };
  }, []);

  const recommendedGames = useMemo(() => games.filter((game) => game.is_recommended), [games]);

  const filteredGames = useMemo(() => {
    // Sin búsqueda ni filtros activos, mostrar toda la biblioteca desde la primera carga.
    const normalized = query.trim().toLocaleLowerCase("es");
    const noPlatformFilter = !activePlatform || activePlatform === "Todas";
    const noGenreFilter = !activeGenre || activeGenre === "Todas";
    const noSearch = normalized.length === 0;

    let result = noPlatformFilter && noGenreFilter && noSearch
      ? [...games]
      : games.filter((game) => {
          const platformMatch = noPlatformFilter || (game.platforms || []).some((platform) => platform.name === activePlatform);
          const genreMatch = noGenreFilter || game.genre === activeGenre;
          const searchable = [game.title, game.studio, game.genre, game.platform, game.description]
            .filter(Boolean).join(" ").toLocaleLowerCase("es");
          const searchMatch = noSearch || searchable.includes(normalized);
          return platformMatch && genreMatch && searchMatch;
        });

    if (sort === "az") result = [...result].sort((a, b) => a.title.localeCompare(b.title, "es"));

    // Prioridad visual del catálogo: Switch, Wii U, otras consolas y retro.
    // La clasificación usa las plataformas asignadas, nunca el título del juego.
    const platformPriority = (game) => {
      const names = (game.platforms || []).map((platform) => platform.name);
      if (names.some((name) => name === "Nintendo Switch" || name === "Nintendo Switch 2")) return 0;
      if (names.some((name) => name.toLowerCase().includes("wii u"))) return 1;
      if (names.some((name) => ["Nintendo 64", "Nintendo GameCube", "Super Nintendo"].includes(name))) return 3;
      return 2;
    };
    return [...result].sort((a, b) => platformPriority(a) - platformPriority(b));
  }, [games, activePlatform, activeGenre, query, sort]);

  useEffect(() => { setCurrentPage(1); }, [activePlatform, activeGenre, query, sort]);

  const pageSize = 18;
  const totalPages = Math.max(1, Math.ceil(filteredGames.length / pageSize));
  const paginatedGames = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredGames.slice(start, start + pageSize);
  }, [filteredGames, currentPage]);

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
        <div className="section-heading catalog-heading"><div><span className="eyebrow">ENCUENTRA TU PARTIDA</span><h2 id="catalog-title">Explora el catálogo</h2><p className="section-description">Una biblioteca para cada tipo de jugador.</p></div><div className="catalog-total"><strong>{games.length}</strong><span>JUEGOS<br />EN BIBLIOTECA</span></div></div>
        <div className="mobile-catalog-filters" aria-label="Filtros del catálogo">
          <label className="mobile-catalog-search"><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar videojuegos…" aria-label="Buscar videojuegos" /></label>
          <label>Plataforma<select value={activePlatform} onChange={(event) => setActivePlatform(event.target.value)}>{[{ name: ALL_PLATFORMS_LABEL, slug: "todas" }, ...platforms].map((platform) => <option key={platform.slug} value={platform.name}>{platform.name}</option>)}</select></label>
          <label>Género<select value={activeGenre} onChange={(event) => setActiveGenre(event.target.value)}>{GENRES.map((genre) => <option key={genre} value={genre}>{genre === "Todas" ? "Todos los géneros" : genre}</option>)}</select></label>
          <label>Ordenar<select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Destacados</option><option value="az">Nombre: A–Z</option></select></label>
          <button type="button" onClick={() => { setActivePlatform("Todas"); setActiveGenre("Todas"); setQuery(""); setSort("featured"); }}>Limpiar filtros</button>
        </div>
        <div className="catalog-status"><span>{filteredGames.length} {filteredGames.length === 1 ? "JUEGO ENCONTRADO" : "JUEGOS ENCONTRADOS"}</span><span className="status-line" /><span>GAMESTATION LIBRARY</span></div>
        {gamesLoading
          ? <div className="grid"><div className="empty"><strong>Cargando videojuegos…</strong><p>Estamos consultando la biblioteca de GameStation.</p></div></div>
          : gamesError
            ? <div className="grid"><div className="empty"><strong>No se pudo cargar la biblioteca</strong><p>{gamesError}</p></div></div>
            : games.length === 0
              ? <div className="grid"><div className="empty"><strong>La biblioteca está vacía</strong><p>Agrega videojuegos desde tu base de datos de Supabase para mostrarlos aquí.</p></div></div>
          : filteredGames.length === 0
            ? <div className="grid"><div className="empty"><strong>No encontramos videojuegos</strong><p>Prueba con otra búsqueda o cambia los filtros seleccionados.</p></div></div>
            : <>
              <div className="grid">{paginatedGames.map((game) => <GameCard key={game.id} game={game} onSelect={handleOpenDetails} selected={activeGame?.id === game.id} />)}</div>
              {totalPages > 1 && <nav className="catalog-pagination" aria-label="Paginación del catálogo">
                <button type="button" className="page-arrow" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1}>← <span>Anterior</span></button>
                <div className="page-numbers">{Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => <button type="button" key={page} className={currentPage === page ? "current" : ""} onClick={() => setCurrentPage(page)} aria-current={currentPage === page ? "page" : undefined}>{page}</button>)}</div>
                <button type="button" className="page-arrow" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage === totalPages}><span>Siguiente</span> →</button>
              </nav>}
              <div className="catalog-page-caption">Mostrando {Math.min((currentPage - 1) * pageSize + 1, filteredGames.length)}–{Math.min(currentPage * pageSize, filteredGames.length)} de {filteredGames.length} juegos</div>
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
