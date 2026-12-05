import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

// Lee las credenciales únicamente desde el equipo local.
if (existsSync(".env.local")) {
  const envText = readFileSync(".env.local", "utf8");
  for (const line of envText.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    process.env[match[1]] = value;
  }
}

const supabaseUrl = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !secretKey) {
  console.error("Faltan SUPABASE_URL y SUPABASE_SECRET_KEY en .env.local.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const bucket = "game-images";
const platformId = 4; // Nintendo Wii U
const games = [
  { id: "mario-kart-8", title: "Mario Kart 8", studio: "Nintendo", genre: "Carreras", code: "AMKE01" },
  { id: "the-legend-of-zelda-breath-of-the-wild", title: "The Legend of Zelda: Breath of the Wild", studio: "Nintendo", genre: "Aventura", code: "ALZE01" },
  { id: "the-legend-of-zelda-twilight-princess-hd", title: "The Legend of Zelda: Twilight Princess HD", studio: "Nintendo", genre: "Aventura", code: "AZAE01" },
  { id: "super-smash-bros-wii-u", title: "Super Smash Bros. for Wii U", studio: "Nintendo", genre: "Lucha", code: "AXFE01" },
  { id: "the-amazing-spider-man-ultimate-edition", title: "The Amazing Spider-Man: Ultimate Edition", studio: "Activision", genre: "Acción", code: "AMZE52" },
  { id: "zombiu", title: "ZombiU", studio: "Ubisoft", genre: "Acción", code: "AZUE41" },
  { id: "the-lego-movie-videogame", title: "The LEGO Movie Videogame", studio: "Warner Bros. Interactive Entertainment", genre: "Aventura", code: "ALAEWR" },
  { id: "the-legend-of-zelda", title: "The Legend of Zelda", studio: "Nintendo", genre: "Aventura", code: "FBAE" },
  { id: "the-legend-of-zelda-the-wind-waker-hd", title: "The Legend of Zelda: The Wind Waker HD", studio: "Nintendo", genre: "Aventura", code: "BCZE01" },
  { id: "rayman-legends", title: "Rayman Legends", studio: "Ubisoft", genre: "Aventura", code: "ARME41" },
  { id: "donkey-kong-country-tropical-freeze", title: "Donkey Kong Country: Tropical Freeze", studio: "Retro Studios", genre: "Aventura", code: "ARKE01" },
  { id: "castlevania-iii-draculas-curse", title: "Castlevania III: Dracula's Curse", studio: "Konami", genre: "Acción", code: "FCHE" }
];

async function downloadCover(game) {
  const urls = [
    `https://art.gametdb.com/wiiu/cover/US/${game.code}.png`,
    `https://art.gametdb.com/wiiu/cover/EN/${game.code}.png`,
    `https://art.gametdb.com/wiiu/cover/US/${game.code}.jpg`,
    `https://art.gametdb.com/wiiu/cover/EN/${game.code}.jpg`
  ];
  let lastError;
  for (const url of urls) {
    try {
      const response = await fetch(url, { headers: { "User-Agent": "GameStation-cover-uploader/1.0" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!bytes.length || bytes.length > 15 * 1024 * 1024) throw new Error("Tamaño de imagen no válido");
      const metadata = await sharp(bytes, { failOn: "none" }).metadata();
      if (!metadata.width || !metadata.height) throw new Error("El archivo descargado no es una imagen válida");
      const output = await sharp(bytes, { failOn: "none" })
        .rotate()
        .resize({ width: 600, height: 900, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82, effort: 5, smartSubsample: true })
        .toBuffer();
      return { game, output, originalBytes: bytes.length, sourceUrl: url };
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`No se pudo obtener la carátula de ${game.title}: ${lastError?.message || "sin respuesta"}`);
}

// Primero descarga y convierte las 12 carátulas. Si falta alguna, no registra juegos incompletos.
const prepared = [];
for (const game of games) {
  console.log(`Descargando y optimizando: ${game.title}`);
  const result = await downloadCover(game);
  prepared.push(result);
  console.log(`WebP listo: ${(result.originalBytes / 1024).toFixed(0)} KB → ${(result.output.length / 1024).toFixed(0)} KB`);
}

// Sube WebP a Storage con caché de un año.
const rows = [];
for (const item of prepared) {
  const path = `nintendo-wii-u/${item.game.id}.webp`;
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, item.output, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: true
  });
  if (uploadError) throw uploadError;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  rows.push({
    id: item.game.id,
    title: item.game.title,
    display_title: item.game.title,
    studio: item.game.studio,
    platform: "Nintendo Wii U",
    genre: item.game.genre,
    status: null,
    tag: null,
    description: null,
    cover_image: data.publicUrl,
    backdrop: null,
    gallery: [],
    is_recommended: false
  });
  console.log(`Storage OK: ${item.game.title}`);
}

// Registra los juegos y su relación con la plataforma. No toca otras plataformas ni recomendaciones.
const { error: gamesError } = await supabase.from("games").upsert(rows, { onConflict: "id" });
if (gamesError) throw gamesError;

const relations = games.map((game) => ({ game_id: game.id, platform_id: platformId }));
const { error: relationError } = await supabase.from("game_platforms").upsert(relations, {
  onConflict: "game_id,platform_id",
  ignoreDuplicates: true
});
if (relationError) throw relationError;

const originalTotal = prepared.reduce((sum, item) => sum + item.originalBytes, 0);
const webpTotal = prepared.reduce((sum, item) => sum + item.output.length, 0);
console.log("\\nTerminado: 12 juegos Wii U registrados con carátulas WebP en Supabase.");
console.log(`Peso total: ${(originalTotal / 1024 / 1024).toFixed(2)} MB → ${(webpTotal / 1024 / 1024).toFixed(2)} MB`);
console.log(`Reducción: ${Math.round((1 - webpTotal / originalTotal) * 100)}%`);
console.log("Las imágenes originales de otras consolas no se modificaron.");
