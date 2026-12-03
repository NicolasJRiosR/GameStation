# GameStation — Catálogo de juegos

Catálogo web estático para mostrar videojuegos por consola, categoría y disponibilidad. No requiere servidor ni dependencias: abre `index.html` en un navegador.

## Estructura

```text
gamestation/
├── index.html
├── css/
│   └── styles.css
├── js/
│   ├── catalogo.js
│   └── juegos.js
├── .gitignore
├── .nojekyll
└── README.md
```

## Agregar o editar juegos

1. Abre `js/juegos.js`.
2. Copia el ejemplo comentado dentro de `window.GAMESTATION_JUEGOS`.
3. Completa la información. Si agregas más de un juego, separa los objetos con una coma.
4. Guarda y recarga la página.

Cada juego usa estos campos:

- `title`: nombre que verá el cliente.
- `studio`: estudio o distribuidor.
- `platform`: `PlayStation 5`, `Xbox Series X|S` o `Nintendo Switch`.
- `genre`: `Acción`, `Aventura`, `Deportes`, `RPG`, `Familia` o `Carreras`.
- `icon`: emoji que se muestra en la portada ilustrada.
- `cover`: color o degradado CSS, por ejemplo `linear-gradient(135deg, #23434e, #693e5b)`.
- `status`: por ejemplo `Disponible` o `Pocas unidades`.
- `tag`: etiqueta breve, como `NUEVO` o `EXCLUSIVO`.

No se usan calificaciones ni servicios externos. Para publicar imágenes reales, se pueden agregar al proyecto y enlazarlas desde el catálogo.

## Subir el proyecto a GitHub

Crea un repositorio vacío en GitHub. Luego, desde una terminal ubicada dentro de esta carpeta, ejecuta (reemplaza `USUARIO` y `REPOSITORIO`):

```bash
git init
git add .
git commit -m "Crear catálogo GameStation"
git branch -M main
git remote add origin https://github.com/USUARIO/REPOSITORIO.git
git push -u origin main
```

## Publicar con GitHub Pages

1. En el repositorio, abre **Settings → Pages**.
2. En **Build and deployment**, elige **Deploy from a branch**.
3. Selecciona la rama `main` y la carpeta `/ (root)`; guarda.
4. GitHub mostrará la dirección pública cuando termine de publicar.

Al actualizar juegos, vuelve a subir los cambios:

```bash
git add .
git commit -m "Actualizar catálogo de juegos"
git push
```
