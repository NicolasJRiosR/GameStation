# GameStation

Catálogo de videojuegos construido con React 18, Vite y Supabase.

## Requisitos y desarrollo
Se recomienda Node.js 20 LTS.
\`\`\`bash
npm ci
npm run dev
\`\`\`

Configura \`.env.local\` con las variables públicas:
\`\`\`dotenv
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=TU_CLAVE_PUBLICA
\`\`\`
Nunca expongas claves \`service_role\`, secret keys ni credenciales privadas en variables \`VITE_*\`.

## Comandos
\`\`\`bash
npm test
npm run build
npm run preview
npm run upload:games
npm run upload:ps2
npm run upload:ps5
\`\`\`

## Estructura
\`\`\`text
src/
├── App.jsx
├── components/games/       # tarjetas y miniaturas
├── features/games/         # normalización, filtros, orden y paginación pura
├── lib/                    # Supabase, medios y paleta de imágenes
└── services/               # acceso a datos
scripts/                    # automatización de portadas
tests/                      # pruebas unitarias
css/
├── styles.css               # punto de entrada; conserva el orden de carga
├── foundation.css            # variables, base, navegación y secciones principales
├── refinements.css           # punto de entrada de refinamientos
│   └── refinements/           # componentes, navegación, Nosotros y showcase
├── catalog.css               # punto de entrada del catálogo
│   └── catalog/               # filtros, sidebar, cuadrícula, tema y responsive
├── responsive.css            # ajustes responsive generales
└── games/
    ├── cards.css             # estructura común de tarjetas
    └── consoles/             # estilos aislados por consola (Wii U, Switch, Xbox, PS2 y PS5)
\`\`\`

## Catálogo y datos
Los videojuegos y consolas se consultan desde \`games\`, \`platforms\` y \`game_platforms\`. No se modifica el esquema ni los registros de Supabase desde esta reorganización.

La búsqueda, los filtros y la paginación del catálogo consultan Supabase. La interfaz recibe los registros de la página solicitada (18 por defecto); el orden destacado conserva la prioridad de consolas mediante metadatos ligeros. Los temas visuales por consola están aislados en hojas CSS independientes y se cargan en el orden definido por `css/styles.css`.

## Calidad
GitHub Actions ejecuta \`npm ci\`, \`npm test\` y \`npm run build\` en cada push o pull request hacia \`main\`.

## Imágenes
El cargador de portadas convierte a WebP. Las credenciales privadas deben permanecer en el entorno local y nunca subirse al repositorio.
