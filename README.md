# GameStation

Catálogo de videojuegos construido con React 18, Vite y Supabase.

## Requisitos y desarrollo

Se recomienda Node.js 20 LTS (Node.js 20.9 o superior para el cargador de imágenes).

```bash
npm ci
npm run dev
```

Configura `.env.local` con las variables públicas:

```dotenv
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=TU_CLAVE_PUBLICA
```

Nunca expongas claves `service_role`, secret keys ni credenciales privadas en variables `VITE_*`.

## Comandos

```bash
npm test
npm run lint
npm run build
npm run preview
npm run upload:games
npm run upload:ps2
npm run upload:ps5
```

El proceso de carga, los formatos de manifiesto, las opciones `--only`, `--dry-run` y `--refresh-covers` están descritos en [docs/game-upload-workflow.md](docs/game-upload-workflow.md).

## Estructura

```text
src/
├── App.jsx                       # composición de página y coordinación de estado
├── components/
│   ├── catalog/                  # filtros laterales y sección del catálogo
│   └── games/                    # tarjetas, miniaturas y diálogo de detalles
├── config/                       # constantes del catálogo y opciones de interfaz
├── features/games/                # normalización, filtros, orden y utilidades puras
├── lib/                          # cliente Supabase y utilidades multimedia
└── services/                     # consultas y caché de datos Supabase
scripts/
├── upload-games.mjs              # flujo de carga y actualización de juegos
└── upload-config.mjs             # bucket y parámetros de conversión de portadas
tests/                             # pruebas unitarias
css/                               # estilos organizados por secciones y consolas
docs/                              # procesos operativos
```

## Catálogo y datos

Los videojuegos y consolas se consultan desde `games`, `platforms` y `game_platforms`. La interfaz está separada del acceso a datos: los componentes reciben datos y callbacks, mientras que `src/services/games.service.js` concentra las consultas a Supabase y su caché. El cliente público de Supabase se configura en `src/lib/supabase.js`.

La búsqueda, los filtros y la paginación consultan Supabase. La interfaz recibe los registros de la página solicitada (18 por defecto); el orden destacado conserva la prioridad de consolas mediante metadatos ligeros. Los temas visuales por consola están aislados en hojas CSS independientes y se cargan en el orden definido por `css/styles.css`.

## Calidad

- ESLint revisa errores comunes de JavaScript y JSX.
- Stylelint revisa errores básicos en las hojas CSS.
- `npm test` ejecuta las pruebas unitarias.
- GitHub Actions ejecuta instalación, pruebas, lint y build en cada push o pull request hacia `main`.

Los comandos de lint descargan versiones fijadas de ESLint y Stylelint mediante `npx`; no añaden dependencias de ejecución al frontend.

## Imágenes y secretos

El cargador de portadas convierte imágenes a WebP. Las credenciales privadas deben permanecer en el entorno local y nunca subirse al repositorio. La aplicación web usa exclusivamente la clave pública publishable.
