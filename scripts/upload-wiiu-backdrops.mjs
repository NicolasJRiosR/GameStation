import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

// Las credenciales permanecen en el equipo local; nunca se guardan en el repositorio.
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
const games = [
  { id: "mario-kart-8", title: "Mario Kart 8", url: "https://images.launchbox-app.com/ad236d29-8cf6-49b0-938e-79ed489c7d70.jpg" },
  { id: "the-legend-of-zelda-breath-of-the-wild", title: "The Legend of Zelda: Breath of the Wild", url: "https://images.launchbox-app.com/464a5085-c516-4040-9a54-85820db137f5.jpg" },
  { id: "the-legend-of-zelda-twilight-princess-hd", title: "The Legend of Zelda: Twilight Princess HD", url: "https://images.launchbox-app.com/c0ae2a81-97e8-493f-9be1-f41c90686f5a.jpg" },
  { id: "super-smash-bros-wii-u", title: "Super Smash Bros. for Wii U", url: "https://images.launchbox-app.com/da450e87-b43e-4be3-9952-37c3c95de225.png" },
  { id: "the-amazing-spider-man-ultimate-edition", title: "The Amazing Spider-Man: Ultimate Edition", url: "https://images.launchbox-app.com/2ed5ff61-3ed0-481d-9295-4966eb6f520e.jpg" },
  { id: "zombiu", title: "ZombiU", url: "https://images.launchbox-app.com/a3e7201d-f418-45e5-a167-5a0b99f0b9a8.jpg" },
  { id: "the-lego-movie-videogame", title: "The LEGO Movie Videogame", url: "https://images.launchbox-app.com/3e95a596-2773-4693-969c-28ff4a227113.jpg" },
  { id: "the-legend-of-zelda", title: "The Legend of Zelda", url: "https://images.launchbox-app.com/88f0b57a-1478-4015-a7a4-0c2fe61cf681.png" },
  { id: "the-legend-of-zelda-the-wind-waker-hd", title: "The Legend of Zelda: The Wind Waker HD", url: "https://images.launchbox-app.com/03b4ecb1-3a20-423a-9e58-c5d2f62a5d89.jpg" },
  { id: "rayman-legends", title: "Rayman Legends", url: "https://images.launchbox-app.com/a85ab014-6677-4dee-b19e-8ceda9c0c811.jpg" },
  { id: "donkey-kong-country-tropical-freeze", title: "Donkey Kong Country: Tropical Freeze", url: "https://images.launchbox-app.com/2a7614c9-1c9a-4f2f-b8ed-cf3bbb3c7c39.jpg" },
  { id: "castlevania-iii-draculas-curse", title: "Castlevania III: Dracula's Curse", url: "https://images.launchbox-app.com/f3d67854-6bff-4254-8152-94431b1a2386.jpg" }
];

async function prepare(game) {
  const response = await fetch(game.url, {
    headers: { "User-Agent": "GameStation-artwork-uploader/1.0" }
  });
  if (!response.ok) throw new Error(`${game.title}: descarga HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > 25 * 1024 * 1024) {
    throw new Error(`${game.title}: tamaño de archivo no válido`);
  }

  const image = sharp(bytes, { failOn: "error" }).rotate();
  const metadata = await image.metadata();
  if (!metadata.width || !metadata.height || metadata.width < 600 || metadata.width / metadata.height < 1.25) {
    throw new Error(`${game.title}: la imagen no tiene formato horizontal o resolución suficiente (${metadata.width}x${metadata.height})`);
  }

  const output = await image
    .resize({ width: 1600, height: 1000, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 84, effort: 5, smartSubsample: true })
    .toBuffer();

  return { ...game, output, width: metadata.width, height: metadata.height };
}

// Validar y convertir todas las imágenes antes de tocar Storage o la base de datos.
const prepared = [];
for (const game of games) {
  console.log(`Descargando: ${game.title}`);
  const item = await prepare(game);
  prepared.push(item);
  console.log(`Imagen horizontal validada: ${item.width}x${item.height}`);
}

const updates = [];
for (const item of prepared) {
  const path = `nintendo-wii-u/backdrops/${item.id}.webp`;
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, item.output, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: true
  });
  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  updates.push({ id: item.id, url: data.publicUrl });
  console.log(`Storage OK: ${item.title}`);
}

// Solo actualiza backdrop. Las carátulas verticales (cover_image) y demás datos quedan intactos.
for (const item of updates) {
  const { data, error } = await supabase
    .from("games")
    .update({ backdrop: item.url })
    .eq("id", item.id)
    .select("id");

  if (error) throw error;
  if (!data?.length) throw new Error(`No se actualizó el registro ${item.id}; verifica el ID y los permisos de games.`);
  console.log(`Base de datos OK: ${item.id}`);
}

console.log("\nTerminado: 12 imágenes horizontales guardadas en Supabase Storage y vinculadas en games.backdrop.");
console.log("No se modificaron cover_image, los datos de los juegos, las recomendaciones ni otras plataformas.");
