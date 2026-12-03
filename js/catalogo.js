const games = Array.isArray(window.GAMESTATION_JUEGOS) ? window.GAMESTATION_JUEGOS : [];
let activePlatform = "Todas";
let activeGameId = null;

const grid = document.querySelector("#grid");
const categoryRows = document.querySelector("#categoryRows");
const search = document.querySelector("#search");
const genre = document.querySelector("#genre");
const sort = document.querySelector("#sort");
const featuredRail = document.querySelector("#featuredRail");
const featuredImage = document.querySelector("#featuredBackdrop");
const dialog = document.querySelector("#gameDialog");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

function safeImage(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const url = value.trim();
  return /^(https?:\/\/|\/|\.\/)/i.test(url) ? url : "";
}

function consoleLabel(platform) {
  if (platform === "PlayStation 5") return "PS5";
  if (platform === "Xbox Series X|S") return "XBOX";
  if (platform === "Nintendo Switch") return "SWITCH";
  return platform || "MULTIPLATAFORMA";
}

function imageMarkup(source, alt, className = "") {
  const src = safeImage(source);
  return src
    ? '<img class="' + className + '" src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt) + '" loading="lazy">'
    : '<span class="cover-placeholder" aria-hidden="true">GS</span>';
}

function filteredGames() {
  const query = search.value.trim().toLocaleLowerCase("es");
  let result = games.filter((game) => {
    const platformMatch = activePlatform === "Todas" || game.platform === activePlatform;
    const genreMatch = genre.value === "Todas" || game.genre === genre.value;
    const text = [game.title, game.studio, game.genre, game.platform, game.description].join(" ").toLocaleLowerCase("es");
    return platformMatch && genreMatch && text.includes(query);
  });
  if (sort.value === "az") result = [...result].sort((a, b) => a.title.localeCompare(b.title, "es"));
  return result;
}

function gameCard(game) {
  const id = escapeHtml(game.id || game.title);
  return '<article class="game-card" role="button" tabindex="0" data-game-id="' + id + '" aria-label="Ver detalles de ' + escapeHtml(game.title) + '">' +
    '<div class="game-cover">' + imageMarkup(game.coverImage, game.title) +
    (game.tag ? '<span class="tag">' + escapeHtml(game.tag) + '</span>' : '') + '</div>' +
    '<div class="game-card-body"><h4>' + escapeHtml(game.title) + '</h4><p>' + escapeHtml(game.studio || "GameStation") + '</p>' +
    '<div class="game-card-meta"><span>' + escapeHtml(consoleLabel(game.platform)) + '</span><span class="game-genre">' + escapeHtml(game.genre || "Videojuego") + '</span></div></div></article>';
}

function renderFeatured(selected) {
  const game = selected || null;
  document.querySelector("#featuredName").textContent = game ? game.title : "Tu próxima aventura";
  document.querySelector("#featuredPlatform").textContent = game ? consoleLabel(game.platform) + "  /  " + (game.studio || "GAMESTATION") : "GAMESTATION LIBRARY";
  document.querySelector("#featuredDescription").textContent = game
    ? (game.description || "Descubre todos los detalles de este videojuego en la biblioteca GameStation.")
    : "Estamos preparando nuestra selección de videojuegos. Muy pronto podrás descubrir aquí los títulos destacados de GameStation.";
  document.querySelector("#featuredMeta").innerHTML = game
    ? [game.platform, game.genre, game.status].filter(Boolean).map((item) => '<span class="meta-pill">' + escapeHtml(item) + '</span>').join("")
    : "";
  const image = safeImage(game?.backdrop || game?.coverImage);
  featuredImage.hidden = !image;
  featuredImage.src = image || "";
  document.querySelector("#featuredEmpty").hidden = Boolean(image);
  document.querySelector("#featuredDetails").disabled = !game;
  document.querySelector("#featuredCounter").textContent = game ? "01 / " + String(games.length).padStart(2, "0") : "BIBLIOTECA DESTACADA";
  document.querySelector("#featuredDetails").onclick = () => game && openDetails(game);
  featuredRail.querySelectorAll(".rail-card").forEach((card) => {
    const selectedCard = game && card.dataset.gameId === String(game.id || game.title);
    card.classList.toggle("selected", Boolean(selectedCard));
    card.setAttribute("aria-pressed", selectedCard ? "true" : "false");
  });
}

function renderFeaturedRail() {
  const featured = games.slice(0, 10);
  featuredRail.innerHTML = featured.map((game) => {
    const id = escapeHtml(game.id || game.title);
    return '<button class="rail-card" type="button" data-game-id="' + id + '" aria-pressed="false">' +
      '<span class="rail-thumb">' + imageMarkup(game.coverImage, "") + '</span>' +
      '<span><strong>' + escapeHtml(game.title) + '</strong><small>' + escapeHtml(consoleLabel(game.platform)) + '</small></span></button>';
  }).join("");
  if (!featured.length) featuredRail.innerHTML = '<span class="rail-empty">Los juegos destacados aparecerán aquí.</span>';
}

function renderCatalog() {
  const result = filteredGames();
  document.querySelector("#totalCount").textContent = games.length;
  document.querySelector("#resultCount").textContent = result.length + (result.length === 1 ? " JUEGO ENCONTRADO" : " JUEGOS ENCONTRADOS");

  if (!games.length) {
    categoryRows.innerHTML = "";
    grid.innerHTML = '<div class="empty"><strong>La biblioteca se está preparando</strong><p>Cuando agregues videojuegos en js/juegos.js, aparecerán aquí organizados por género, con sus carátulas y detalles.</p></div>';
    return;
  }

  if (!result.length) {
    categoryRows.innerHTML = "";
    grid.innerHTML = '<div class="empty"><strong>No encontramos videojuegos</strong><p>Prueba con otra búsqueda o cambia los filtros seleccionados.</p></div>';
    return;
  }

  if (search.value.trim() || genre.value !== "Todas" || activePlatform !== "Todas") {
    categoryRows.innerHTML = "";
    grid.innerHTML = result.map(gameCard).join("");
    return;
  }

  grid.innerHTML = "";
  const groups = new Map();
  result.forEach((game) => {
    const key = game.genre || "Otros";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(game);
  });
  categoryRows.innerHTML = Array.from(groups.entries()).map(([name, items]) =>
    '<section class="category-row"><div class="category-row-head"><h3>' + escapeHtml(name) + '</h3><span>' + items.length + (items.length === 1 ? " JUEGO" : " JUEGOS") + '</span></div><div class="category-track">' + items.map(gameCard).join("") + '</div></section>'
  ).join("");
}

function openDetails(game) {
  document.querySelector("#dialogTitle").textContent = game.title;
  document.querySelector("#dialogDescription").textContent = game.description || "No hay una descripción disponible para este videojuego todavía.";
  const facts = [game.studio, game.platform, game.genre, game.status].filter(Boolean);
  document.querySelector("#dialogFacts").innerHTML = facts.map((fact) => '<span class="meta-pill">' + escapeHtml(fact) + '</span>').join("");
  const images = [game.backdrop, ...(Array.isArray(game.gallery) ? game.gallery : [])].map(safeImage).filter(Boolean).slice(0, 3);
  document.querySelector("#dialogGallery").innerHTML = images.map((src) => '<img src="' + escapeHtml(src) + '" alt="Imagen de ' + escapeHtml(game.title) + '" loading="lazy">').join("");
  const dialogImage = document.querySelector("#dialogImage");
  const hero = safeImage(game.backdrop || game.coverImage);
  dialogImage.hidden = !hero;
  dialogImage.src = hero || "";
  if (typeof dialog.showModal === "function") dialog.showModal();
}

function selectGame(id) {
  const game = games.find((item) => String(item.id || item.title) === String(id));
  if (!game) return;
  activeGameId = String(game.id || game.title);
  renderFeatured(game);
}

document.addEventListener("click", (event) => {
  const card = event.target.closest("[data-game-id]");
  if (card) {
    selectGame(card.dataset.gameId);
    if (card.classList.contains("game-card")) {
      const game = games.find((item) => String(item.id || item.title) === card.dataset.gameId);
      if (game) openDetails(game);
    }
  }
});

document.addEventListener("keydown", (event) => {
  const card = event.target.closest?.(".game-card");
  if (card && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    const game = games.find((item) => String(item.id || item.title) === card.dataset.gameId);
    if (game) { selectGame(card.dataset.gameId); openDetails(game); }
  }
});

document.querySelectorAll(".platform").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".platform").forEach((item) => {
      item.classList.remove("active");
      item.setAttribute("aria-pressed", "false");
    });
    button.classList.add("active");
    button.setAttribute("aria-pressed", "true");
    activePlatform = button.dataset.platform;
    renderCatalog();
  });
});

document.querySelectorAll("[data-scroll]").forEach((button) => {
  button.addEventListener("click", () => {
    const rail = document.getElementById(button.dataset.scroll);
    if (rail) rail.scrollBy({ left: Number(button.dataset.direction) * 260, behavior: "smooth" });
  });
});

search.addEventListener("input", renderCatalog);
genre.addEventListener("change", renderCatalog);
sort.addEventListener("change", renderCatalog);
document.querySelector("#dialogClose").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
document.querySelector("#year").textContent = new Date().getFullYear();

renderFeaturedRail();
renderFeatured(games[0] || null);
renderCatalog();