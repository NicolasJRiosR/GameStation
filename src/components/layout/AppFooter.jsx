import React from "react";
export default function AppFooter() {
  return (
      <footer className="footer"><a className="brand footer-brand" href="#inicio" aria-label="GameStation, inicio"><img className="footer-logo" src={`${import.meta.env.BASE_URL}images/logo-gamestation.png`} alt="GameStation" /></a><span>© <span id="year" /> GAMESTATION · TODOS LOS DERECHOS RESERVADOS</span><a href="#inicio" className="back-top">VOLVER ARRIBA ↑</a></footer>
  );
}
