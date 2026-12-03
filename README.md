# GameStation — Biblioteca gamer

Sitio estático de GameStation construido con HTML, CSS y JavaScript puro. No requiere servidor ni framework: abre \`index.html\` en un navegador o publícalo con GitHub Pages.

## Estructura

\`\`\`text
gamestation/
├── index.html
├── css/
│   └── styles.css
├── js/
│   ├── catalogo.js
│   └── juegos.js
└── README.md
\`\`\`

## Funcionalidades

- Apartados principales **Nosotros** y **Catálogo**.
- Portada destacada que cambia al seleccionar un videojuego.
- Biblioteca organizada automáticamente por género.
- Búsqueda por título, estudio, plataforma, género y descripción.
- Filtros por PlayStation 5, Xbox Series X|S y Nintendo Switch.
- Orden alfabético y vista de detalles con galería.
- Diseño adaptable a escritorio, tablet y móvil.
- Respeta la preferencia del sistema para reducir animaciones.

## Agregar videojuegos

Edita \`js/juegos.js\` y agrega objetos al arreglo \`window.GAMESTATION_JUEGOS\`. Ejemplo:

\`\`\`js
{
  id: "slug-del-juego",
  title: "Nombre del videojuego",
  studio: "Estudio o distribuidor",
  platform: "PlayStation 5",
  genre: "Acción",
  status: "Disponible",
  tag: "DESTACADO",
  description: "Descripción del videojuego.",
  coverImage: "assets/juegos/nombre-cover.jpg",
  backdrop: "assets/juegos/nombre-backdrop.jpg",
  gallery: [
    "assets/juegos/nombre-01.jpg",
    "assets/juegos/nombre-02.jpg"
  ]
}
\`\`\`

Campos:
- \`id\`: identificador único recomendado.
- \`title\`: nombre del juego.
- \`studio\`: estudio o distribuidor.
- \`platform\`: \`PlayStation 5\`, \`Xbox Series X|S\` o \`Nintendo Switch\`.
- \`genre\`: género del juego.
- \`status\` y \`tag\`: etiquetas opcionales.
- \`description\`: descripción que se muestra en el destacado y en detalles.
- \`coverImage\`: carátula del juego.
- \`backdrop\`: imagen panorámica para el destacado y la ficha.
- \`gallery\`: hasta tres imágenes adicionales para la ficha.

Las imágenes pueden guardarse en \`assets/juegos/\` o alojarse en un servicio de almacenamiento como Supabase Storage. Usa imágenes propias o URLs públicas autorizadas que correspondan exactamente al videojuego. La interfaz no incluye imágenes inventadas ni inventario de demostración.

## Logos y redes sociales

Los iconos de PlayStation, Xbox, Nintendo, Instagram, TikTok, YouTube y Discord se cargan desde Simple Icons CDN. Los enlaces de redes sociales están configurados como destinos generales; reemplázalos en \`index.html\` por los perfiles oficiales de GameStation cuando tengas las URLs.

## Supabase (preparación futura)

La interfaz mantiene los datos separados en \`js/juegos.js\` y consume un arreglo con el mismo esquema descrito arriba. Esto permite sustituir la fuente local por una consulta a Supabase y URLs de Supabase Storage sin reconstruir los componentes visuales. Actualmente no hay una integración ni credenciales de Supabase configuradas.

## Publicar con GitHub Pages

1. Abre **Settings → Pages** en el repositorio.
2. En **Build and deployment**, selecciona **Deploy from a branch**.
3. Elige \`main\` y la carpeta \`/(root)\`; guarda.
4. GitHub mostrará la URL cuando termine el despliegue.
