const games = Array.isArray(window.GAMESTATION_JUEGOS)
  ? window.GAMESTATION_JUEGOS
  : [];

let activePlatform = "Todas";
const grid = document.querySelector("#grid");
const search = document.querySelector("#search");
const genre = document.querySelector("#genre");
const sort = document.querySelector("#sort");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function getConsoleLabel(platform) {
  if (platform === "PlayStation 5") return "PS5";
  if (platform === "Xbox Series X|S") return "XBOX";
  if (platform === "Nintendo Switch") return "SWITCH";
  return escapeHtml(platform);
}

function renderGames() {
  const query = search.value.trim().toLocaleLowerCase("es");
  let filteredGames = games.filter((game) => {
    const matchesPlatform = activePlatform === "Todas" || game.platform === activePlatform;
    const matchesGenre = genre.value === "Todas" || game.genre === genre.value;
    const searchableText = `${game.title} ${game.studio} ${game.genre} ${game.platform}`.toLocaleLowerCase("es");
    return matchesPlatform && matchesGenre && searchableText.includes(query);
  });

  if (sort.value === "az") {
    filteredGames = [...filteredGames].sort((a, b) => a.title.localeCompare(b.title, "es"));
  }

  document.querySelector("#resultCount").textContent =
    `${filteredGames.length} ${filteredGames.length === 1 ? "juego encontrado" : "juegos encontrados"}`;
  document.querySelector("#totalCount").textContent = games.length;

  if (filteredGames.length === 0) {
    const message = games.length === 0
      ? "Pronto encontrarás aquí los juegos disponibles."
      : "Prueba con otra búsqueda o cambia los filtros.";
    grid.innerHTML = `<div class="empty"><strong>${games.length === 0 ? "Catálogo en actualización" : "No encontramos juegos"}</strong>${message}</div>`;
    return;
  }

  grid.innerHTML = filteredGames.map((game) => `
    <article class="card">
      <div class="cover" style="--cover:${escapeHtml(game.cover)}">
        <span class="tag">${escapeHtml(game.tag)}</span>
        <span class="cover-icon" aria-hidden="true">${escapeHtml(game.icon)}</span>
      </div>
      <div class="card-body">
        <h3 title="${escapeHtml(game.title)}">${escapeHtml(game.title)}</h3>
        <div class="studio">${escapeHtml(game.studio)} · ${escapeHtml(game.genre)}</div>
        <div class="card-meta">
          <span class="console-tag">${getConsoleLabel(game.platform)}</span>
          <span class="status ${game.status === "Pocas unidades" ? "limited" : ""}">${escapeHtml(game.status)}</span>
        </div>
      </div>
    </article>
  `).join("");
}

document.querySelectorAll(".platform").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".platform").forEach((item) => {
      item.classList.remove("active");
      item.setAttribute("aria-pressed", "false");
    });
    button.classList.add("active");
    button.setAttribute("aria-pressed", "true");
    activePlatform = button.dataset.platform;
    renderGames();
  });
});

search.addEventListener("input", renderGames);
genre.addEventListener("change", renderGames);
sort.addEventListener("change", renderGames);
renderGames();
