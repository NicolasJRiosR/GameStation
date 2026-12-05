import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

// Credenciales locales; nunca se guardan en GitHub.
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
const platforms = [
  { id: 5, name: "Nintendo Switch", folder: "nintendo-switch" },
  { id: 6, name: "Nintendo Switch 2", folder: "nintendo-switch-2" }
];

const games = [
  { id: "leyendas-pokemon-z-a", title: "Leyendas Pokémon: Z-A", studio: "Game Freak", genre: "RPG", platform: "Nintendo Switch", platformId: 5, folder: "nintendo-switch", gameTdb: "ALZLA" },
  { id: "teenage-mutant-ninja-turtles-mutants-unleashed", title: "Teenage Mutant Ninja Turtles: Mutants Unleashed", studio: "AHEARTFULOFGAMES", genre: "Acción", platform: "Nintendo Switch", platformId: 5, folder: "nintendo-switch", gameTdb: "BDQAA" },
  { id: "super-mario-3d-all-stars", title: "Super Mario 3D All-Stars", studio: "Nintendo", genre: "Aventura", platform: "Nintendo Switch", platformId: 5, folder: "nintendo-switch", gameTdb: "AVP3A" },
  { id: "lego-worlds-switch", title: "LEGO Worlds", studio: "TT Games", genre: "Aventura", platform: "Nintendo Switch", platformId: 5, folder: "nintendo-switch", gameTdb: "ACL4A" },
  { id: "lego-marvel-super-heroes-2-switch", title: "LEGO Marvel Super Heroes 2", studio: "TT Games", genre: "Acción", platform: "Nintendo Switch", platformId: 5, folder: "nintendo-switch", gameTdb: "AEANB" },
  { id: "arms", title: "ARMS", studio: "Nintendo", genre: "Lucha", platform: "Nintendo Switch", platformId: 5, folder: "nintendo-switch", gameTdb: "AABEA", alternateCodes: ["AABQA"] },
  { id: "plants-vs-zombies-battle-for-neighborville-complete-edition", title: "Plants vs. Zombies: Battle for Neighborville Complete Edition", studio: "PopCap Games", genre: "Disparos", platform: "Nintendo Switch", platformId: 5, folder: "nintendo-switch", sourceUrl: "https://kinect.lt/20568-superlarge_default/plants-vs-zombies-battle-for-neighborville-complete-edition-switch.jpg", allowSquareCover: true },
  { id: "hyrule-warriors-age-of-imprisonment", title: "Hyrule Warriors: Age of Imprisonment", studio: "Koei Tecmo Games / AAA Studio", genre: "Acción", platform: "Nintendo Switch 2", platformId: 6, folder: "nintendo-switch-2", sourceUrl: "https://www.gameshopasia.com/cdn/shop/files/NSWHyruleWarriorsAgeofImprisonment.jpg?v=1762316269" }
];

const maxBytes = 15 * 1024 * 1024;
const headers = { "User-Agent": "GameStation-cover-uploader/1.0" };

async function fetchImage(url, allowSquareCover = false) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > maxBytes) throw new Error("Tamaño de imagen no válido");
  const preparedImage = sharp(bytes, { failOn: "none" }).rotate().trim({ background: "#ffffff", threshold: 10 });
  const metadata = await preparedImage.metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("La imagen no tiene dimensiones válidas");
  }

  let output;
  if (metadata.height > metadata.width) {
    output = await preparedImage
      .resize({ width: 600, height: 900, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86, effort: 5, smartSubsample: true })
      .toBuffer();
  } else if (allowSquareCover && metadata.height === metadata.width) {
    // Algunas ediciones digitales de Switch solo tienen arte cuadrado.
    // Se conserva completo y se centra en un lienzo vertical, sin recortarlo ni deformarlo.
    const square = await preparedImage
      .resize({ width: 600, height: 600, fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
    output = await sharp({
      create: { width: 600, height: 900, channels: 4, background: "#ffffff" }
    })
      .composite([{ input: square, gravity: "center" }])
      .webp({ quality: 86, effort: 5, smartSubsample: true })
      .toBuffer();
  } else {
    throw new Error(`La imagen no es vertical (${metadata.width}x${metadata.height})`);
  }
  return { output, inputBytes: bytes.length, width: metadata.width, height: metadata.height, url };
}

async function prepareGame(game) {
  const urls = game.sourceUrl
    ? [game.sourceUrl]
    : [...new Set([game.gameTdb, ...(game.alternateCodes || [])])].flatMap((code) =>
        ["US", "EN", "EUR"].flatMap((region) =>
          ["png", "jpg"].map((ext) => `https://art.gametdb.com/switch/coverHQ/${region}/${code}.${ext}`)
        )
      );

  let lastError;
  for (const url of urls) {
    try {
      const image = await fetchImage(url, game.allowSquareCover);
      return { game, ...image };
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`No se pudo validar la carátula de ${game.title}: ${lastError?.message || "sin respuesta"}`);
}

async function assertNoDuplicates() {
  const ids = games.map((game) => game.id);
  const titles = games.map((game) => game.title);
  const [{ data: byId, error: idError }, { data: byTitle, error: titleError }] = await Promise.all([
    supabase.from("games").select("id,title").in("id", ids),
    supabase.from("games").select("id,title").in("title", titles)
  ]);
  if (idError) throw idError;
  if (titleError) throw titleError;
  const found = [...(byId || []), ...(byTitle || [])];
  if (found.length) {
    throw new Error("Se encontraron juegos existentes. No se modificó nada: " + found.map((game) => `${game.title} (${game.id})`).join(", "));
  }
  const { data: platformRows, error: platformError } = await supabase
    .from("platforms").select("id,name").in("id", platforms.map((platform) => platform.id));
  if (platformError) throw platformError;
  for (const platform of platforms) {
    if (!platformRows?.some((row) => row.id === platform.id && row.name === platform.name)) {
      throw new Error(`No coincide la plataforma ${platform.name}; no se modificó nada.`);
    }
  }
}

await assertNoDuplicates();
console.log("Sin duplicados: preparando las ocho carátulas antes de escribir en Supabase.");

const prepared = [];
for (const game of games) {
  console.log(`Descargando y optimizando: ${game.title}`);
  const item = await prepareGame(game);
  prepared.push(item);
  console.log(`Validada ${item.width}x${item.height}${game.allowSquareCover ? " (adaptada a lienzo vertical, sin recorte)" : ""} → ${(item.output.length / 1024).toFixed(0)} KB`);
}

const uploadedPaths = [];
const insertedIds = [];
try {
  // Primero subir todas las imágenes; no tocar la tabla hasta que todas estén listas.
  for (const item of prepared) {
    const path = `${item.game.folder}/${item.game.id}.webp`;
    const { error } = await supabase.storage.from(bucket).upload(path, item.output, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: false
    });
    if (error) throw error;
    uploadedPaths.push(path);
    item.storagePath = path;
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    item.publicUrl = data.publicUrl;
    console.log(`Storage OK: ${path}`);
  }

  const rows = prepared.map(({ game, publicUrl }) => ({
    id: game.id,
    title: game.title,
    studio: game.studio,
    platform: game.platform,
    genre: game.genre,
    cover_image: publicUrl,
    is_recommended: false
  }));
  const { error: insertError } = await supabase.from("games").insert(rows);
  if (insertError) throw insertError;
  insertedIds.push(...rows.map((row) => row.id));

  const relations = games.map((game) => ({ game_id: game.id, platform_id: game.platformId }));
  const { error: relationError } = await supabase.from("game_platforms").insert(relations);
  if (relationError) throw relationError;

  const { data: verified, error: verifyError } = await supabase
    .from("games").select("id,title,cover_image").in("id", insertedIds);
  if (verifyError) throw verifyError;
  if (verified?.length !== games.length || verified.some((row) => !row.cover_image)) {
    throw new Error("La verificación final no encontró los ocho juegos con carátula.");
  }

  console.log("\nCarga completada: 8 juegos registrados y 8 carátulas WebP verificadas.");
  for (const row of verified) console.log(`OK: ${row.title} — ${row.cover_image}`);
} catch (error) {
  console.error("Falló la carga. Iniciando limpieza únicamente de los registros y archivos creados por esta ejecución.");
  if (insertedIds.length) {
    await supabase.from("game_platforms").delete().in("game_id", insertedIds);
    await supabase.from("games").delete().in("id", insertedIds);
  }
  if (uploadedPaths.length) await supabase.storage.from(bucket).remove(uploadedPaths);
  throw error;
}
