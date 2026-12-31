import React from "react";
export default function IntroSection() {
  return (
      <div className="about-experience" id="nosotros">
      <section className="intro" aria-labelledby="intro-title">
        <div className="intro-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> TU UNIVERSO GAMER</div>
          <h1 id="intro-title">Juega. Explora.<br /><span>Vive la experiencia.</span></h1>
          <p>En GameStation reunimos videojuegos para cada estilo de jugador. Explora nuestra biblioteca, descubre nuevas aventuras y encuentra tu próxima partida.</p>
          <div className="intro-actions">
            <a className="button button-primary" href="#catalogo">Explorar catálogo <span aria-hidden="true">↗</span></a>
            <a className="text-link" href="https://wa.me/573124622250?text=Hola%2C%20estoy%20interesado%20en%20agendar%20una%20cita%20con%20GameStation.%20%C2%BFMe%20podr%C3%ADan%20brindar%20informaci%C3%B3n%3F" target="_blank" rel="noreferrer">Agenda tu cita <span aria-hidden="true">↓</span></a>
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
  );
}
