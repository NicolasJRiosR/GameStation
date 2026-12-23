# Flujo de carga y actualización de videojuegos

Este documento describe el proceso que utiliza `scripts/upload-games.mjs` para cargar juegos y portadas en Supabase.

## Requisitos

- Node.js 20.9 o superior.
- Dependencias instaladas con `npm ci`.
- Un archivo local `.env.local` con las credenciales privadas del proyecto:

```dotenv
SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_SECRET_KEY=TU_CLAVE_SECRETA
```

También se admite `SUPABASE_SERVICE_ROLE_KEY` como nombre alternativo. Estas credenciales solo se usan en el script local: nunca deben llevar el prefijo `VITE_`, entrar en el frontend ni subirse a GitHub.

## Comandos disponibles

| Comando | Uso |
| --- | --- |
| `npm run upload:games` | Abre el flujo interactivo para elegir plataforma y registrar juegos. |
| `npm run upload:ps2` | Usa el manifiesto integrado de PlayStation 2. |
| `npm run upload:ps5` | Usa el manifiesto integrado de PlayStation 5. |

Argumentos adicionales:

- `--manifest=ruta/al/manifiesto.json`: usa un manifiesto JSON local.
- `--only=id-uno,id-dos`: limita la ejecución a los IDs indicados.
- `--dry-run`: descarga y valida las portadas, pero no sube archivos ni modifica registros.
- `--refresh-covers`: vuelve a generar y reemplaza la referencia de portada de juegos existentes.

Ejemplos:

```bash
npm run upload:games -- --dry-run
npm run upload:ps2 -- --only=black,tekken-5 --dry-run
npm run upload:ps5 -- --only=fortnite --refresh-covers --dry-run
npm run upload:games -- --manifest=./manifests/switch.json --only=game-one,game-two
```

## Formato del manifiesto

El manifiesto contiene una plataforma y una lista de juegos:

```json
{
  "platform": {
    "slug": "playstation-5",
    "folder": "playstation-5"
  },
  "games": [
    {
      "id": "game-one",
      "title": "Nombre del juego",
      "studio": "Estudio",
      "genre": "Aventura",
      "coverUrl": "https://example.com/cover.jpg",
      "description": "Descripción opcional",
      "fallbackUrls": [],
      "referer": "https://example.com/",
      "trimWhite": true
    }
  ]
}
```

Cada juego requiere `id`, `title`, `studio`, `genre` y `coverUrl`. Los IDs deben ser únicos y usar minúsculas, números y guiones. La URL de portada debe ser HTTPS. `fallbackUrls`, `referer`, `description` y `trimWhite` son opcionales.

## Qué hace el proceso

1. Lee `.env.local` sin sobrescribir variables que ya existan en el entorno.
2. Comprueba la conexión y localiza la plataforma por su `slug`.
3. Consulta los juegos existentes por ID y título, y comprueba las relaciones de `game_platforms`.
4. Rechaza IDs repetidos, títulos duplicados y registros existentes asociados a una plataforma distinta o incompletos.
5. Descarga cada portada (y prueba las URL alternativas si las hay), valida el tamaño y que sea una imagen vertical.
6. Recorta márgenes blancos conectados al borde cuando corresponde y convierte la imagen a WebP de 600 × 900, calidad 90.
7. Si se usa `--dry-run`, termina aquí sin escribir en Storage ni en las tablas.
8. En una ejecución real, sube las imágenes al bucket público `game-images`, inserta juegos nuevos y su relación de plataforma, o actualiza únicamente `cover_image` al refrescar un juego existente.
9. Consulta los registros al final y comprueba que todos los juegos procesados tienen portada.

Los archivos se guardan en `<platform.folder>/<game.id>.webp`. Al refrescar una portada se añade un sufijo temporal para no sobrescribir el objeto anterior.

## Datos que puede modificar

- Juego nuevo: inserta los campos básicos en `games` y su vínculo en `game_platforms`.
- Juego existente con `--refresh-covers`: actualiza únicamente `games.cover_image`.
- Storage: añade los objetos WebP correspondientes al bucket `game-images`.

El script no cambia las galerías, los vídeos, los campos de recomendación ni las imágenes de otros juegos. Si una operación falla, intenta restaurar las referencias de portada previas, eliminar los registros insertados en esa ejecución y retirar los objetos que alcanzó a subir. La reversión es compensatoria; revisa el resultado de la ejecución si se produce un error durante la propia limpieza.

## Recomendaciones de ejecución

1. Ejecuta primero `--dry-run`.
2. Revisa los IDs, los títulos, la consola elegida y las fuentes de imagen que aparecen en la salida.
3. Ejecuta la carga real solo después de validar el resultado.
4. No compartas `.env.local`, claves secretas ni logs que contengan credenciales.
