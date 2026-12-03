# GameStation — React + Vite

Biblioteca gamer construida con React y Vite. Conserva la identidad visual oscura con acentos violetas y azules y separa los datos del catálogo de los componentes de interfaz.

## Requisitos
- Node.js 18 o superior
- npm

## Desarrollo local
\`\`\`bash
npm install
npm run dev
\`\`\`

## Compilar para producción
\`\`\`bash
npm run build
npm run preview
\`\`\`

El resultado de producción se genera en \`dist/\`.

## Estructura
\`\`\`text
gamestation/
├── index.html
├── package.json
├── css/
│   └── styles.css
└── src/
    ├── App.jsx
    ├── main.jsx
    └── data/
        └── games.js
\`\`\`

## Agregar videojuegos
Edita \`src/data/games.js\`. Cada juego debe seguir este esquema:

\`\`\`js
{
  id: "elden-ring",
  title: "Elden Ring",
  studio: "FromSoftware",
  platform: "PlayStation 5",
  genre: "RPG",
  status: "Disponible",
  tag: "DESTACADO",
  description: "Descripción del videojuego.",
  coverImage: "/assets/juegos/elden-ring-cover.jpg",
  backdrop: "/assets/juegos/elden-ring-backdrop.jpg",
  gallery: ["/assets/juegos/elden-ring-01.jpg"]
}
\`\`\`

Plataformas admitidas por los filtros: \`PlayStation 5\`, \`Xbox Series X|S\` y \`Nintendo Switch\`. Las imágenes pueden guardarse en \`public/assets/juegos/\` o servirse desde una URL pública autorizada.

## Supabase
La interfaz consume un módulo de datos independiente (\`src/data/games.js\`). La futura integración puede reemplazar esa fuente por un servicio asíncrono de Supabase y URLs de Storage sin rehacer los componentes. No se han añadido credenciales ni una conexión ficticia.

## Logos y redes
Los iconos de plataformas y redes usan Simple Icons CDN. Cambia los enlaces provisionales de redes en \`src/App.jsx\` por las cuentas oficiales de GameStation.
