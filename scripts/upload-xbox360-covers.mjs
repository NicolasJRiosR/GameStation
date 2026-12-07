import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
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
const sourceFolder = join("covers", platform.folder);
const maxBytes = 15 * 1024 * 1024;
const supportedExtensions = [".webp", ".png", ".jpg", ".jpeg"];

const games = [
  { id: "assassins-creed-xbox-360", title: "Assassin's Creed", studio: "Ubisoft Montreal", genre: "Acción / Aventura" },
  { id: "assassins-creed-ii-xbox-360", title: "Assassin's Creed II", studio: "Ubisoft Montreal", genre: "Acción / Aventura" },
  { id: "blur-xbox-360", title: "Blur", studio: "Bizarre Creations", genre: "Carreras" },
  { id: "call-of-duty-black-ops-xbox-360", title: "Call of Duty: Black Ops", studio: "Treyarch", genre: "Acción / Shooter" },
  { id: "call-of-duty-black-ops-ii-xbox-360", title: "Call of Duty: Black Ops II", studio: "Treyarch", genre: "Acción / Shooter" },
  { id: "crash-mind-over-mutant-xbox-360", title: "Crash: Mind over Mutant", studio: "Radical Entertainment", genre: "Plataformas / Acción" },
  { id: "crash-of-the-titans-xbox-360", title: "Crash of the Titans", studio: "Radical Entertainment", genre: "Plataformas / Acción" },
  { id: "dragon-ball-z-budokai-hd-collection-xbox-360", title: "Dragon Ball Z: Budokai HD Collection", studio: "Dimps", genre: "Lucha" },
  { id: "crysis-3-xbox-360", title: "Crysis 3", studio: "Crytek", genre: "Acción / Shooter" },
  { id: "dantes-inferno-xbox-360", title: "Dante's Inferno", studio: "Visceral Games", genre: "Acción" },
  { id: "darksiders-ii-xbox-360", title: "Darksiders II", studio: "Vigil Games", genre: "Acción / Aventura" },
  { id: "dark-souls-ii-xbox-360", title: "Dark Souls II", studio: "FromSoftware", genre: "RPG / Acción" }
];

function findCover(game) {
  for (const extension of supportedExtensions) {
    const path = join(sourceFolder, `${game.id}${extension}`);
    if (existsSync(path)) return path;
  }
  return null;
}

async function prepareGame(game) {
  const sourcePath = findCover(game);
  if (!sourcePath) {
    throw new Error(`Falta la carátula de "${game.title}". Archivo esperado: ${sourceFolder}/${game.id}.{webp|png|jpg|jpeg}. No se ha subido ni registrado ningún juego.`);
  }

  const bytes = readFileSync(sourcePath);
  if (!bytes.length || bytes.length > maxBytes) {
    throw new Error(`Tamaño de imagen no válido para ${game.title} (máximo 15 MB).`);
  }

  const image = sharp(bytes, { failOn: "none" }).rotate();
  const metadata = await image.metadata();
  if (!metadata.width || !metadata.height || metadata.height <= metadata.width) {
    throw new Error(`La carátula de ${game.title} debe ser vertical. Detectado: ${metadata.width || "?"}x${metadata.height || "?"}.`);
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

  console.log(`Preparando las ${games.length} carátulas locales de Xbox 360...`);
  const prepared = [];
  for (const game of games) {
    console.log(`Validando: ${game.title}`);
    const item = await prepareGame(game);
    prepared.push(item);
    console.log(`OK ${item.width}x${item.height} → ${(item.output.length / 1024).toFixed(0)} KB WebP`);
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
    item.publicUrl = supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    console.log(`Storage OK: ${path}`);
  }

  const rows = prepared.map(({ game, publicUrl }) => ({
    id: game.id,
    title: game.title,
    studio: game.studio,
    platform: platform.name,
    genre: game.genre,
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
    throw new Error(`La verificación final no encontró los ${games.length} juegos con carátula.`);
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
