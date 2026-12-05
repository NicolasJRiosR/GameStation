import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

// Las credenciales se leen solo desde .env.local en el equipo local.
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

// Solo ediciones físicas de Wii U. No incluye títulos de Consola Virtual.
const games = [
  { id: "donkey-kong-country-tropical-freeze", title: "Donkey Kong Country: Tropical Freeze", code: "ARKE01" },
  { id: "mario-kart-8", title: "Mario Kart 8", code: "AMKE01" },
  { id: "rayman-legends", title: "Rayman Legends", code: "ARME41" },
  { id: "super-smash-bros-wii-u", title: "Super Smash Bros. for Wii U", code: "AXFE01" },
  { id: "the-amazing-spider-man-ultimate-edition", title: "The Amazing Spider-Man: Ultimate Edition", code: "AMZE52" },
  { id: "the-legend-of-zelda-breath-of-the-wild", title: "The Legend of Zelda: Breath of the Wild", code: "ALZE01" },
  { id: "the-legend-of-zelda-the-wind-waker-hd", title: "The Legend of Zelda: The Wind Waker HD", code: "BCZE01" },
  { id: "the-legend-of-zelda-twilight-princess-hd", title: "The Legend of Zelda: Twilight Princess HD", code: "AZAE01" },
  { id: "the-lego-movie-videogame", title: "The LEGO Movie Videogame", code: "ALAEWR" },
  { id: "zombiu", title: "ZombiU", code: "AZUE41" }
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
        .webp({ quality: 84, effort: 5, smartSubsample: true })
        .toBuffer();
      return { game, output, originalBytes: bytes.length, sourceUrl: url };
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`No se pudo obtener la carátula de ${game.title}: ${lastError?.message || "sin respuesta"}`);
}

// Comprueba que todos los juegos ya existan antes de tocar Storage.
for (const game of games) {
  const { data, error } = await supabase.from("games").select("id").eq("id", game.id).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error(`No existe el registro ${game.id}; no se ha subido ninguna carátula.`);
}

// Descarga y valida todas las imágenes primero: si una falla, no se actualiza nada.
const prepared = [];
for (const game of games) {
  console.log(`Descargando carátula original: ${game.title}`);
  const item = await downloadCover(game);
  prepared.push(item);
  console.log(`Imagen lista: ${(item.originalBytes / 1024).toFixed(0)} KB → ${(item.output.length / 1024).toFixed(0)} KB`);
}

// Sube los escaneos optimizados y actualiza exclusivamente cover_image.
for (const item of prepared) {
  const path = `nintendo-wii-u/${item.game.id}.webp`;
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, item.output, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: true
  });
  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  const { error: updateError } = await supabase
    .from("games")
    .update({ cover_image: data.publicUrl })
    .eq("id", item.game.id);
  if (updateError) throw updateError;

  console.log(`Carátula guardada en Supabase: ${item.game.title}`);
}

const originalTotal = prepared.reduce((sum, item) => sum + item.originalBytes, 0);
const webpTotal = prepared.reduce((sum, item) => sum + item.output.length, 0);
console.log("\\nTerminado: 10 carátulas originales de Wii U guardadas en Supabase Storage.");
console.log(`Peso: ${(originalTotal / 1024 / 1024).toFixed(2)} MB → ${(webpTotal / 1024 / 1024).toFixed(2)} MB`);
console.log("No se crearon, eliminaron ni modificaron registros de juegos, relaciones o fondos.");
