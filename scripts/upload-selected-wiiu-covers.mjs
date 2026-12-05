import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

// Credenciales locales: nunca se guardan en GitHub.
if (existsSync(".env.local")) {
  const envText = readFileSync(".env.local", "utf8");
  for (const line of envText.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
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
const games = [
  {
    id: "the-lego-movie-videogame",
    title: "The LEGO Movie Videogame",
    code: "ALAEWR"
  },
  {
    id: "the-legend-of-zelda-the-wind-waker-hd",
    title: "The Legend of Zelda: The Wind Waker HD",
    code: "BCZE01"
  }
];

async function prepareCover(game) {
  const urls = [
    `https://art.gametdb.com/wiiu/cover/US/${game.code}.png`,
    `https://art.gametdb.com/wiiu/cover/EN/${game.code}.png`,
    `https://art.gametdb.com/wiiu/cover/US/${game.code}.jpg`,
    `https://art.gametdb.com/wiiu/cover/EN/${game.code}.jpg`
  ];

  let lastError;
  for (const url of urls) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "GameStation-cover-uploader/1.0" }
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const bytes = Buffer.from(await response.arrayBuffer());
      if (!bytes.length || bytes.length > 15 * 1024 * 1024) {
        throw new Error("Tamaño de imagen no válido");
      }

      const image = sharp(bytes, { failOn: "none" }).rotate();
      const metadata = await image.metadata();
      if (!metadata.width || !metadata.height || metadata.height <= metadata.width) {
        throw new Error(`La imagen no es una carátula vertical válida (${metadata.width}x${metadata.height})`);
      }

      const output = await image
        .resize({ width: 600, height: 900, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 86, effort: 5, smartSubsample: true })
        .toBuffer();

      return { game, output, sourceUrl: url, width: metadata.width, height: metadata.height };
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(`No se pudo obtener la portada original de ${game.title}: ${lastError?.message || "sin respuesta"}`);
}

// Comprobar los dos registros antes de descargar o modificar Storage.
for (const game of games) {
  const { data, error } = await supabase
    .from("games")
    .select("id")
    .eq("id", game.id)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error(`No existe el juego ${game.id}; no se modificó nada.`);
}

// Descargar y validar ambas imágenes primero. Si alguna falla, no se sube ninguna.
const prepared = [];
for (const game of games) {
  console.log(`Buscando carátula original: ${game.title}`);
  const item = await prepareCover(game);
  prepared.push(item);
  console.log(`Validada: ${item.width}x${item.height} → ${(item.output.length / 1024).toFixed(0)} KB`);
}

// Sustituir únicamente las dos portadas en Storage y en games.cover_image.
for (const item of prepared) {
  const path = `nintendo-wii-u/${item.game.id}.webp`;
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, item.output, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: true
  });
  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  const { data: updated, error: updateError } = await supabase
    .from("games")
    .update({ cover_image: data.publicUrl })
    .eq("id", item.game.id)
    .select("id")
    .single();
  if (updateError) throw updateError;
  if (!updated) throw new Error(`No se confirmó la actualización de ${item.game.title}`);

  console.log(`Carátula guardada en Supabase: ${item.game.title}`);
}

console.log("\\nListo: se reemplazaron solo las dos carátulas seleccionadas en game-images.");
console.log("No se modificaron backdrop, los demás juegos ni otras plataformas.");
