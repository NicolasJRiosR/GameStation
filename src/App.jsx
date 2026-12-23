import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";

const GameDetailsDialog = lazy(() => import("./components/games/GameDetailsDialog.jsx"));
import CatalogSection from "./components/catalog/CatalogSection.jsx";
import AppNavigation from "./components/layout/AppNavigation.jsx";
import IntroSection from "./components/layout/IntroSection.jsx";
import FeaturedShowcase from "./components/layout/FeaturedShowcase.jsx";
import AppFooter from "./components/layout/AppFooter.jsx";
import { ALL_GENRES, ALL_PLATFORMS_LABEL, CATALOG_PAGE_SIZE, CATALOG_SORT_OPTIONS } from "./config/catalog.js";
import { DEFAULT_POSTER_PALETTE, extractGamePalette } from "./lib/imagePalette.js";
import { fetchCatalogData, fetchCatalogPage } from "./services/games.service.js";

function App() {
  const [activePlatform, setActivePlatform] = useState(ALL_PLATFORMS_LABEL);
  const [platforms, setPlatforms] = useState([]);
  const [activeGenre, setActiveGenre] = useState(ALL_GENRES[0]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [sort, setSort] = useState(CATALOG_SORT_OPTIONS[0].value);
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
  const [metadataRetryCount, setMetadataRetryCount] = useState(0);
  const [pageRetryCount, setPageRetryCount] = useState(0);
  const [activeGame, setActiveGame] = useState(null);
  const [detailsGame, setDetailsGame] = useState(null);
  const [activeNav, setActiveNav] = useState("nosotros");
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [posterPalette, setPosterPalette] = useState(DEFAULT_POSTER_PALETTE);
  const [showcaseVisible, setShowcaseVisible] = useState(false);
  const lastManualSelectionRef = useRef(0);

  useEffect(() => {
    let active = true;
    async function loadCatalogMetadata() {
      setGamesLoading(true);
      setCatalogLoading(true);
      setGamesError("");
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
          setGamesError(error?.message?.includes("Faltan VITE_SUPABASE_URL")
            ? "La página está publicada, pero faltan las variables de conexión de Supabase en la configuración del despliegue."
            : "No se pudo cargar la biblioteca. Comprueba tu conexión e inténtalo de nuevo.");
          setCatalogLoading(false);
        }
      } finally {
        if (active) setGamesLoading(false);
      }
    }
    loadCatalogMetadata();
    return () => { active = false; };
  }, [metadataRetryCount]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activePlatform, activeGenre, debouncedQuery, sort]);

  const pageSize = CATALOG_PAGE_SIZE;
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
  }, [gamesLoading, catalogReady, activePlatform, activeGenre, debouncedQuery, sort, currentPage, pageRetryCount]);

  useEffect(() => {
    document.title = "GameStation — Tu universo gamer";
    const yearElement = document.querySelector("#year");
    if (yearElement) yearElement.textContent = new Date().getFullYear();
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
  const closeDetails = useCallback(() => setDetailsGame(null), []);
  const retryCatalog = useCallback(() => {
    if (!catalogReady) setMetadataRetryCount((count) => count + 1);
    else setPageRetryCount((count) => count + 1);
  }, [catalogReady]);

  return <>
    <div className="ambient ambient-one" aria-hidden="true" />
    <div className="ambient ambient-two" aria-hidden="true" />
    <AppNavigation
      activeNav={activeNav}
      showMobileFilters={showMobileFilters}
      activePlatform={activePlatform}
      activeGenre={activeGenre}
      platforms={platforms}
      query={query}
      setActivePlatform={setActivePlatform}
      setActiveGenre={setActiveGenre}
      setQuery={setQuery}
      sort={sort}
      setSort={setSort}
    />

    <main id="inicio">
      <IntroSection />

      <FeaturedShowcase
        activeGame={activeGame}
        posterPalette={posterPalette}
        recommendedGames={recommendedGames}
        selectGame={selectGame}
        setDetailsGame={setDetailsGame}
      />

      <CatalogSection
        activePlatform={activePlatform}
        activeGenre={activeGenre}
        query={query}
        sort={sort}
        platforms={platforms}
        setActivePlatform={setActivePlatform}
        setActiveGenre={setActiveGenre}
        setQuery={setQuery}
        setSort={setSort}
        totalGames={totalGames}
        filteredTotal={filteredTotal}
        gamesLoading={gamesLoading}
        catalogLoading={catalogLoading}
        gamesError={gamesError}
        retryCatalog={retryCatalog}
        games={paginatedGames}
        handleOpenDetails={handleOpenDetails}
        activeGame={activeGame}
        currentPage={visiblePage}
        setCurrentPage={setCurrentPage}
        totalPages={totalPages}
        pageSize={pageSize}
      />

      <AppFooter />
    </main>

    {detailsGame && <Suspense fallback={null}>
      <GameDetailsDialog game={detailsGame} onClose={closeDetails} />
    </Suspense>}
  </>;
}

export default App;
