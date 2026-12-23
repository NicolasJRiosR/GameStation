import React from "react";
import { GamePosterThumbnail } from "../games/index.js";
import { platformLabel } from "../../features/games/catalogUtils.js";
import { safeImage } from "../../lib/media.js";

export default function FeaturedShowcase({
  activeGame,
  posterPalette,
  recommendedGames,
  selectGame,
  setDetailsGame,
}) {
  const featuredImage = safeImage(activeGame?.backdrop || activeGame?.coverImage);

  return (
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
  );
}
