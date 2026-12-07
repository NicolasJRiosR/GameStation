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
const platform = { id: 7, name: "Xbox 360", folder: "xbox-360" };
const indexUrl = "https://raw.githubusercontent.com/xenia-manager/x360db/main/games.json";
const maxBytes = 15 * 1024 * 1024;
const headers = { "User-Agent": "GameStation-cover-uploader/1.0" };

const games = [
  { id: "assassins-creed-xbox-360", title: "Assassin's Creed", aliases: ["Assassin's Creed"], studio: "Ubisoft Montreal", genre: "Acción / Aventura" },
  { id: "assassins-creed-ii-xbox-360", title: "Assassin's Creed II", aliases: ["Assassin's Creed II"], studio: "Ubisoft Montreal", genre: "Acción / Aventura" },
  { id: "blur-xbox-360", title: "Blur", aliases: ["Blur"], studio: "Bizarre Creations", genre: "Carreras" },
  { id: "call-of-duty-black-ops-xbox-360", title: "Call of Duty: Black Ops", aliases: ["Call of Duty: Black Ops"], studio: "Treyarch", genre: "Acción / Shooter" },
  { id: "call-of-duty-black-ops-ii-xbox-360", title: "Call of Duty: Black Ops II", aliases: ["Call of Duty: Black Ops II", "Call of Duty: Black Ops 2"], studio: "Treyarch", genre: "Acción / Shooter" },
  { id: "crash-mind-over-mutant-xbox-360", title: "Crash: Mind over Mutant", aliases: ["Crash: Mind over Mutant", "Crash Bandicoot: Mind over Mutant"], studio: "Radical Entertainment", genre: "Plataformas / Acción" },
  { id: "crash-of-the-titans-xbox-360", title: "Crash of the Titans", aliases: ["Crash of the Titans"], studio: "Radical Entertainment", genre: "Plataformas / Acción" },
  { id: "dragon-ball-z-budokai-hd-collection-xbox-360", title: "Dragon Ball Z: Budokai HD Collection", aliases: ["Dragon Ball Z: Budokai HD Collection", "Dragon Ball Z Budokai HD Collection"], studio: "Dimps", genre: "Lucha" },
  { id: "crysis-3-xbox-360", title: "Crysis 3", aliases: ["Crysis 3"], studio: "Crytek", genre: "Acción / Shooter" },
  { id: "dantes-inferno-xbox-360", title: "Dante's Inferno", aliases: ["Dante's Inferno", "Dantes Inferno"], studio: "Visceral Games", genre: "Acción" },
  { id: "darksiders-ii-xbox-360", title: "Darksiders II", aliases: ["Darksiders II", "Darksiders 2"], studio: "Vigil Games", genre: "Acción / Aventura" },
  { id: "dark-souls-ii-xbox-360", title: "Dark Souls II", aliases: ["Dark Souls II", "Dark Souls 2"], studio: "FromSoftware", genre: "RPG / Acción" }
];

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

async function getXbox360Index() {
  const response = await fetch(indexUrl, { headers });
  if (!response.ok) throw new Error(`No se pudo consultar el catálogo de Xbox 360 (HTTP ${response.status}).`);
  const index = await response.json();
  if (!Array.isArray(index)) throw new Error("El índice de Xbox 360 tiene un formato inesperado.");
  return index;
}

async function resolveSources() {
  const index = await getXbox360Index();
  const resolved = [];

  for (const game of games) {
    const wanted = new Set(game.aliases.map(normalize));
    const matches = index.filter((entry) => wanted.has(normalize(entry.title)));
    const match = matches.find((entry) => entry.boxart) || matches[0];

    if (!match || !match.boxart) {
      throw new Error(`No se encontró una carátula oficial en el índice para "${game.title}". No se ha subido ni registrado ningún juego. Revisa el título o la fuente antes de continuar.`);
    }

    resolved.push({
      ...game,
      sourceUrl: match.boxart.replace(/^http:/, "https:"),
      sourceTitle: match.title,
      developer: match.developer || game.studio,
      sourceGenre: Array.isArray(match.genre) && match.genre.length ? match.genre.join(" / ") : game.genre
    });
  }

  return resolved;
}

async function prepareImage(game) {
  const response = await fetch(game.sourceUrl, { headers });
  if (!response.ok) throw new Error(`HTTP ${response.status} al descargar la carátula de ${game.title}`);

  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > maxBytes) throw new Error(`Tamaño de imagen no válido para ${game.title}`);

  const image = sharp(bytes, { failOn: "none" }).rotate();
  const metadata = await image.metadata();
  if (!metadata.width || !metadata.height || metadata.height <= metadata.width) {
    throw new Error(`La carátula de ${game.title} no tiene formato vertical válido (${metadata.width || "?"}x${metadata.height || "?"}).`);
  }

  const output = await image
    .resize({ width: 600, height: 900, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 86, effort: 5, smartSubsample: true })
    .toBuffer();

  return { game, output, width: metadata.width, height: metadata.height };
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
    throw new Error("Ya existen juegos con estos identificadores o títulos. No se modificó nada: " +
      found.map((game) => `${game.title} (${game.id})`).join(", "));
  }

  const { data: platformRow, error: platformError } = await supabase
    .from("platforms").select("id,name").eq("id", platform.id).maybeSingle();
  if (platformError) throw platformError;
  if (!platformRow || platformRow.name !== platform.name) {
    throw new Error("No coincide la plataforma Xbox 360 (ID 7); no se modificó nada.");
  }
}

const uploadedPaths = [];
const insertedIds = [];

try {
  await assertNoDuplicates();

  console.log("Buscando las 12 carátulas oficiales de Xbox 360...");
  const resolved = await resolveSources();

  const prepared = [];
  for (const game of resolved) {
    console.log(`Descargando y validando: ${game.title} — ${game.sourceTitle}`);
    const item = await prepareImage(game);
    prepared.push(item);
    console.log(`Carátula validada: ${item.width}x${item.height} → ${(item.output.length / 1024).toFixed(0)} KB`);
  }

  // Primero subir todas las imágenes; no registrar juegos hasta que todas estén listas.
  for (const item of prepared) {
    const path = `${platform.folder}/${item.game.id}.webp`;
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
    studio: game.developer,
    platform: platform.name,
    genre: game.sourceGenre,
    cover_image: publicUrl,
    is_recommended: false
  }));

  const { error: insertError } = await supabase.from("games").insert(rows);
  if (insertError) throw insertError;
  insertedIds.push(...rows.map((row) => row.id));

  const relations = games.map((game) => ({ game_id: game.id, platform_id: platform.id }));
  const { error: relationError } = await supabase.from("game_platforms").insert(relations);
  if (relationError) throw relationError;

  const { data: verified, error: verifyError } = await supabase
    .from("games").select("id,title,cover_image").in("id", insertedIds);
  if (verifyError) throw verifyError;
  if (verified?.length !== games.length || verified.some((row) => !row.cover_image)) {
    throw new Error("La verificación final no encontró los 12 juegos con carátula.");
  }

  console.log(`\nCarga completada: ${games.length} juegos registrados y ${games.length} carátulas WebP verificadas en Supabase.`);
  for (const row of verified) console.log(`OK: ${row.title} — ${row.cover_image}`);
} catch (error) {
  console.error("\nFalló la carga. Limpiando únicamente los registros y archivos creados por esta ejecución.");
  if (insertedIds.length) {
    await supabase.from("game_platforms").delete().in("game_id", insertedIds);
    await supabase.from("games").delete().in("id", insertedIds);
  }
  if (uploadedPaths.length) {
    const { error: cleanupError } = await supabase.storage.from(bucket).remove(uploadedPaths);
    if (cleanupError) console.error("No se pudieron eliminar algunos archivos de Storage:", cleanupError.message);
  }
  console.error(error.message);
  process.exitCode = 1;
}
