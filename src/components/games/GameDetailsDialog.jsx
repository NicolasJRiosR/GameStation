import React, { useEffect, useRef } from "react";
import { safeImage, youtubeEmbedUrl } from "../../lib/media.js";

export default function GameDetailsDialog({ game, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    if (!dialog.open) dialog.showModal();
    const handleClose = () => onClose();
    dialog.addEventListener("close", handleClose);

    return () => {
      dialog.removeEventListener("close", handleClose);
      if (dialog.open) dialog.close();
    };
  }, [onClose]);

  const backdrop = safeImage(game.backdrop || game.coverImage);
  const video = youtubeEmbedUrl(game.video_url);
  const gallery = (Array.isArray(game.gallery) ? game.gallery : []).filter(safeImage).slice(0, 8);

  return (
    <dialog
      className="game-dialog"
      ref={dialogRef}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <button className="dialog-close" type="button" aria-label="Cerrar detalles" onClick={onClose}>×</button>
      <div className="dialog-art">
        {backdrop && <img src={backdrop} alt={game.title} loading="lazy" decoding="async" />}
        <div className="dialog-art-shade" />
      </div>
      <div className="dialog-content">
        <span className="eyebrow">DETALLES DEL JUEGO</span>
        <h2>{game.title}</h2>
        <p className="dialog-description">{game.description || "No hay una descripción disponible para este videojuego todavía."}</p>
        <div className="dialog-facts">
          {[game.studio, game.platform, game.genre, game.status].filter(Boolean).map((fact) => (
            <span className="meta-pill" key={fact}>{fact}</span>
          ))}
        </div>
        {video && <div className="dialog-video">
          <iframe
            src={video}
            title={`Gameplay de ${game.title}`}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>}
        <div className="dialog-gallery">
          {gallery.map((src) => (
            <img key={src} src={src} alt={`Gameplay de ${game.title}`} loading="lazy" decoding="async" />
          ))}
        </div>
      </div>
    </dialog>
  );
}
