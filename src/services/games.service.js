import { supabase } from "../lib/supabase.js";
import { getPlatformPriority, normalizeGameRecord } from "../features/games/gameData.js";

const GAME_FIELDS = "id, title, display_title, studio, platform, genre, status, tag, description, cover_image, backdrop, gallery, video_url, is_recommended";
const GAME_SELECT = `${GAME_FIELDS}, game_platforms(platforms(id, name, slug))`;
const PAGE_SIZE_DEFAULT = 18;
const CATALOG_CACHE_TTL = 30_000;
const CATALOG_CACHE_LIMIT = 40;
const catalogCache = new Map();

function getCachedCatalogResult(key, loader) {
  const now = Date.now();
  const cached = catalogCache.get(key);
  if (cached && cached.expiresAt > now) {
    // Refresh insertion order so frequently used filters stay in the small LRU cache.
    catalogCache.delete(key);
    catalogCache.set(key, cached);
    return cached.promise;
  }

  if (cached) catalogCache.delete(key);

  const entry = {
    expiresAt: now + CATALOG_CACHE_TTL,
    promise: Promise.resolve().then(loader),
  };
  catalogCache.set(key, entry);

  entry.promise.catch(() => {
    if (catalogCache.get(key) === entry) catalogCache.delete(key);
  });

  while (catalogCache.size > CATALOG_CACHE_LIMIT) {
    catalogCache.delete(catalogCache.keys().next().value);
  }

  return entry.promise;
}

function applyCatalogFilters(query, { activePlatform, activeGenre, query: searchQuery }) {
  if (activePlatform && activePlatform !== "Todas") {
    query = query.eq("game_platforms.platforms.name", activePlatform);
  }

  if (activeGenre && activeGenre !== "Todas") {
    query = activeGenre === "Sin género"
      ? query.is("genre", null)
      : query.eq("genre", activeGenre);
  }

  // Remove PostgREST grammar and wildcard characters before building the OR expression.
  const term = String(searchQuery || "")
    .trim()
    .replace(/[%,()'"\\_*]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (term) {
    const pattern = `%${term}%`;
    query = query.or([
      `title.ilike.${pattern}`,
      `display_title.ilike.${pattern}`,
      `studio.ilike.${pattern}`,
      `genre.ilike.${pattern}`,
      `platform.ilike.${pattern}`,
      `description.ilike.${pattern}`,
    ].join(","));
  }

  return query;
}

function catalogSelect(activePlatform, fields = GAME_SELECT) {
  if (!activePlatform || activePlatform === "Todas") return fields;
  return fields.replace(
    "game_platforms(platforms(",
    "game_platforms!inner(platforms!inner("
  );
}

async function loadCatalogData() {
  const [platformsResult, genresResult, recommendedResult, countResult] = await Promise.allSettled([
    supabase.from("game_platforms").select("platforms(id, name, slug)"),
    supabase.from("games").select("genre"),
    supabase.from("games").select(GAME_SELECT).eq("is_recommended", true).order("title", { ascending: true }),
    supabase.from("games").select("id", { count: "exact", head: true }),
  ]);

  const platformError = platformsResult.status === "rejected"
    ? platformsResult.reason
    : platformsResult.value.error;
  const genresError = genresResult.status === "rejected"
    ? genresResult.reason
    : genresResult.value.error;
  const recommendedError = recommendedResult.status === "rejected"
    ? recommendedResult.reason
    : recommendedResult.value.error;
  const countError = countResult.status === "rejected"
    ? countResult.reason
    : countResult.value.error;

  if (recommendedError) throw recommendedError;
  if (countError) throw countError;
  if (genresError) throw genresError;

  const platforms = platformError ? [] : [...new Map(
    (platformsResult.value.data || [])
      .map((relation) => relation.platforms)
      .filter(Boolean)
      .map((platform) => [platform.id, platform])
  ).values()].sort((a, b) => a.name.localeCompare(b.name, "es"));

  const genreRows = genresResult.value.data || [];
  const genres = [...new Set(
    genreRows
      .map((game) => String(game.genre || "").trim())
      .filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, "es"));
  if (genreRows.some((game) => !game.genre || !String(game.genre).trim())) {
    genres.push("Sin género");
  }

  return {
    platforms,
    genres,
    recommendedGames: (recommendedResult.value.data || []).map(normalizeGameRecord),
    totalGames: countResult.value.count || 0,
    platformError: platformError || null,
  };
}

export function fetchCatalogData() {
  return getCachedCatalogResult("catalog:metadata", loadCatalogData);
}

async function loadCatalogPage({
  activePlatform = "Todas",
  activeGenre = "Todas",
  query: searchQuery = "",
  sort = "featured",
  page = 1,
  pageSize = PAGE_SIZE_DEFAULT,
} = {}) {
  const safePageSize = Math.max(1, Math.min(100, Number.isInteger(pageSize) ? pageSize : PAGE_SIZE_DEFAULT));
  const safePage = Math.max(1, Number.isInteger(page) ? page : 1);
  const filteredSelect = catalogSelect(activePlatform);
  const metadataSelect = catalogSelect(activePlatform, "id, title, game_platforms(platforms(name))");

  if (sort === "az") {
    let request = supabase
      .from("games")
      .select(filteredSelect, { count: "exact" });
    request = applyCatalogFilters(request, { activePlatform, activeGenre, query: searchQuery });
    const from = (safePage - 1) * safePageSize;
    const { data, error, count } = await request
      .order("title", { ascending: true })
      .range(from, from + safePageSize - 1);

    if (error) throw error;
    const totalCount = count || 0;
    return {
      games: (data || []).map(normalizeGameRecord),
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / safePageSize)),
      currentPage: Math.min(safePage, Math.max(1, Math.ceil(totalCount / safePageSize))),
    };
  }

  // Featured order depends on the console priority, so fetch only lightweight IDs/titles
  // for matching rows, sort those, then retrieve the full records for the requested page.
  const metadata = [];
  let totalCount = 0;
  let offset = 0;
  const metadataBatchSize = 1000;

  // Supabase caps each response; page through lightweight metadata so large libraries
  // do not silently lose records when they exceed the project's API row limit.
  while (true) {
    let metadataRequest = supabase
      .from("games")
      .select(metadataSelect, { count: "exact" });
    metadataRequest = applyCatalogFilters(metadataRequest, {
      activePlatform,
      activeGenre,
      query: searchQuery,
    });
    const { data, error, count } = await metadataRequest
      .order("title", { ascending: true })
      .range(offset, offset + metadataBatchSize - 1);

    if (error) throw error;
    if (offset === 0) totalCount = count || 0;
    metadata.push(...(data || []));
    if (!data || data.length < metadataBatchSize || metadata.length >= totalCount) break;
    offset += data.length;
  }

  const ordered = metadata.map(normalizeGameRecord).sort((a, b) => {
    const priorityDifference = getPlatformPriority(a) - getPlatformPriority(b);
    return priorityDifference || a.title.localeCompare(b.title, "es");
  });

  const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
  const currentPage = Math.min(safePage, totalPages);
  const start = (currentPage - 1) * safePageSize;
  const pageIds = ordered.slice(start, start + safePageSize).map((game) => game.id);

  if (pageIds.length === 0) {
    return { games: [], totalCount, totalPages, currentPage };
  }

  const { data: pageRows, error: pageError } = await supabase
    .from("games")
    .select(GAME_SELECT)
    .in("id", pageIds);

  if (pageError) throw pageError;

  const rowsById = new Map((pageRows || []).map((game) => [game.id, normalizeGameRecord(game)]));
  return {
    games: pageIds.map((id) => rowsById.get(id)).filter(Boolean),
    totalCount,
    totalPages,
    currentPage,
  };
}

export function fetchCatalogPage(options = {}) {
  const normalized = {
    activePlatform: options.activePlatform || "Todas",
    activeGenre: options.activeGenre || "Todas",
    query: String(options.query || "").trim(),
    sort: options.sort || "featured",
    page: Number.isInteger(options.page) ? options.page : 1,
    pageSize: Number.isInteger(options.pageSize) ? options.pageSize : PAGE_SIZE_DEFAULT,
  };
  const key = `catalog:page:${JSON.stringify(normalized)}`;
  return getCachedCatalogResult(key, () => loadCatalogPage(normalized));
}
