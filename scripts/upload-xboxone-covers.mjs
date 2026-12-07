import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, extname } from "node:path";
import { spawnSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

// Credenciales locales: nunca se guardan en GitHub.
if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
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
const supabase = createClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
const bucket = "game-images";
const platform = { id: 8, name: "Xbox One", folder: "xbox-one" };
const maxBytes = 20 * 1024 * 1024;

// Lista exclusiva de Xbox One. Los títulos que existan en otra consola usan IDs independientes.
const games = [
  { id: "call-of-duty-modern-warfare-xbox-one", title: "Call of Duty: Modern Warfare", search: "Call of Duty Modern Warfare 2019", studio: "Infinity Ward", genre: "Acción / Shooter" },
  { id: "star-wars-squadrons-xbox-one", title: "Star Wars: Squadrons", studio: "Motive Studios", genre: "Acción / Simulación" },
  { id: "lego-the-incredibles-xbox-one", title: "LEGO The Incredibles", studio: "TT Games", genre: "Acción / Aventura" },
  { id: "halo-the-master-chief-collection-xbox-one", title: "Halo: The Master Chief Collection", studio: "343 Industries", genre: "Acción / Shooter" },
  { id: "rocket-league-xbox-one", title: "Rocket League", studio: "Psyonix", genre: "Deportes / Carreras" },
  { id: "call-of-duty-black-ops-7-xbox-one", title: "Call of Duty: Black Ops 7", studio: "Treyarch / Raven Software", genre: "Acción / Shooter" },
  { id: "ea-sports-fc-25-xbox-one", title: "EA SPORTS FC 25", studio: "EA Sports", genre: "Deportes / Fútbol" },
  { id: "gang-beasts-xbox-one", title: "Gang Beasts", studio: "Boneloaf", genre: "Lucha / Fiesta" },
  { id: "gears-of-war-3-xbox-one", title: "Gears of War 3", studio: "Epic Games", genre: "Acción / Shooter" },
  { id: "gears-of-war-4-xbox-one", title: "Gears of War 4", studio: "The Coalition", genre: "Acción / Shooter" },
  { id: "gears-of-war-2-xbox-one", title: "Gears of War 2", studio: "Epic Games", genre: "Acción / Shooter" },
  { id: "gears-of-war-ultimate-edition-xbox-one", title: "Gears of War: Ultimate Edition", studio: "The Coalition", genre: "Acción / Shooter" },
  { id: "ufc-4-xbox-one", title: "EA Sports UFC 4", studio: "EA Vancouver", genre: "Deportes / Lucha" },
  { id: "grand-theft-auto-v-xbox-one", title: "Grand Theft Auto V", studio: "Rockstar North", genre: "Acción / Mundo abierto" },
  { id: "skate-3-xbox-one", title: "Skate 3", studio: "EA Black Box", genre: "Deportes / Skate" },
  { id: "assassins-creed-iv-black-flag-xbox-one", title: "Assassin's Creed IV: Black Flag", studio: "Ubisoft Montreal", genre: "Acción / Aventura" },
  { id: "rayman-legends-xbox-one", title: "Rayman Legends", studio: "Ubisoft Montpellier", genre: "Plataformas" },
  { id: "forza-horizon-5-xbox-one", title: "Forza Horizon 5", studio: "Playground Games", genre: "Carreras" }
];

function imageFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return imageFiles(path);
    return [".png", ".jpg", ".jpeg", ".webp"].includes(extname(entry.name).toLowerCase())
      ? [{ path, size: statSync(path).size }] : [];
  }).sort((a, b) => b.size - a.size);
}

async function getFetchartCommand() {
  if (process.platform !== "win32") return "fetchart";
  const executable = join(tmpdir(), "gamestation-fetchart-v1.6.0.exe");
  if (!existsSync(executable)) {
    console.log("Preparando el buscador de carátulas (solo la primera vez)...");
    const response = await fetch("https://github.com/SamuelArther/fetchart/releases/download/v1.6.0/fetchart-windows.exe");
    if (!response.ok) throw new Error("No se pudo descargar fetchart desde GitHub (HTTP " + response.status + ").");
    const bytes = Buffer.from(await response.arrayBuffer());
    const checksum = createHash("sha256").update(bytes).digest("hex");
    const expected = "ae5b1660ac687b5f1a78afea0d047739f03909a3ff1c34a8f580c9596f573a99";
    if (checksum !== expected) throw new Error("La verificación de seguridad de fetchart falló. No se ejecutó el archivo.");
    writeFileSync(executable, bytes);
  }
  return executable;
}

async function downloadCover(game) {
  const folder = mkdtempSync(join(tmpdir(), "gamestation-xboxone-"));
  try {
    const command = await getFetchartCommand();
    const args = [game.search || game.title, "xboxone", "-t", "box", "-y", "-o", folder];
    const result = spawnSync(command, args, { encoding: "utf8", windowsHide: true });
    if (result.error) throw new Error("No se pudo iniciar fetchart: " + result.error.message);
    if (result.status !== 0) throw new Error("fetchart no pudo obtener la portada de " + game.title + ": " + (result.stderr || result.stdout || "").trim());
    const files = imageFiles(folder);
    if (!files.length) throw new Error("fetchart no devolvió imagen para " + game.title + ".");
    const bytes = readFileSync(files[0].path);
    if (!bytes.length || bytes.length > maxBytes) throw new Error("Tamaño de imagen no válido para " + game.title + ".");
    const metadata = await sharp(bytes, { failOn: "none" }).metadata();
    if (!metadata.width || !metadata.height || metadata.height <= metadata.width) {
      throw new Error("La portada de " + game.title + " no es vertical (" + metadata.width + "x" + metadata.height + ").");
    }
    const output = await sharp(bytes, { failOn: "none" }).rotate()
      .resize({ width: 600, height: 900, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86, effort: 5, smartSubsample: true }).toBuffer();
    return { game, output, width: metadata.width, height: metadata.height };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

async function getPendingGames() {
  const { data: platformRow, error: platformError } = await supabase.from("platforms")
    .select("id,name").eq("id", platform.id).maybeSingle();
  if (platformError) throw platformError;
  if (!platformRow || platformRow.name !== platform.name) throw new Error("No coincide Xbox One (ID 8). No se modificó nada.");

  const ids = games.map((game) => game.id);
  const titles = games.map((game) => game.title);
  const [{ data: byId, error: idError }, { data: byTitle, error: titleError }] = await Promise.all([
    supabase.from("games").select("id,title,platform,cover_image").in("id", ids),
    supabase.from("games").select("id,title,platform,cover_image").in("title", titles)
  ]);
  if (idError) throw idError;
  if (titleError) throw titleError;
  const { data: relations, error: relationError } = await supabase.from("game_platforms")
    .select("game_id,platform_id").in("game_id", ids);
  if (relationError) throw relationError;

  const existing = new Map((byId || []).map((row) => [row.id, row]));
  const linked = new Set((relations || []).filter((row) => row.platform_id === platform.id).map((row) => row.game_id));
  const pending = [];
  for (const game of games) {
    const row = existing.get(game.id);
    const sameXboxTitle = (byTitle || []).filter((item) =>
      item.title === game.title && (item.platform === platform.name || linked.has(item.id)));
    if (sameXboxTitle.some((item) => item.id !== game.id)) {
      throw new Error("Ya existe otro registro Xbox One para " + game.title + ". No se modificó nada.");
    }
    if (row) {
      if (row.title !== game.title || row.platform !== platform.name || !row.cover_image || !linked.has(game.id)) {
        throw new Error("El registro " + game.id + " existe, pero está incompleto o no coincide con Xbox One. No se modificó nada.");
      }
      console.log("Ya existe, se omite: " + game.title);
    } else {
      pending.push(game);
    }
  }
  return pending;
}

const uploadedPaths = [];
const insertedIds = [];
try {
  const pending = await getPendingGames();
  if (!pending.length) {
    console.log("Los juegos de esta lista ya están registrados en Xbox One. No hay nada nuevo que cargar.");
    process.exit(0);
  }

  console.log("Juegos nuevos pendientes: " + pending.length);
  const prepared = [];
  for (const game of pending) {
    console.log("Buscando carátula Xbox One: " + game.title);
    const item = await downloadCover(game);
    prepared.push(item);
    console.log("Portada validada: " + item.width + "x" + item.height + " → " + (item.output.length / 1024).toFixed(0) + " KB WebP");
  }

  for (const item of prepared) {
    const path = platform.folder + "/" + item.game.id + ".webp";
    const { error } = await supabase.storage.from(bucket).upload(path, item.output, {
      contentType: "image/webp", cacheControl: "31536000", upsert: false
    });
    if (error) throw error;
    uploadedPaths.push(path);
    item.publicUrl = supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    console.log("Storage OK: " + path);
  }

  const rows = prepared.map(({ game, publicUrl }) => ({
    id: game.id, title: game.title, studio: game.studio, platform: platform.name,
    genre: game.genre, cover_image: publicUrl, is_recommended: false
  }));
  const { error: insertError } = await supabase.from("games").insert(rows);
  if (insertError) throw insertError;
  insertedIds.push(...rows.map((row) => row.id));

  const links = pending.map((game) => ({ game_id: game.id, platform_id: platform.id }));
  const { error: linksError } = await supabase.from("game_platforms").insert(links);
  if (linksError) throw linksError;

  const { data: verified, error: verifyError } = await supabase.from("games")
    .select("id,title,cover_image").in("id", insertedIds);
  if (verifyError) throw verifyError;
  if (verified?.length !== pending.length || verified.some((row) => !row.cover_image)) {
    throw new Error("La verificación final no encontró todos los juegos con carátula.");
  }
  console.log("Carga completada: " + pending.length + " juegos Xbox One con carátulas verificadas.");
  for (const row of verified) console.log("OK: " + row.title);
} catch (error) {
  console.error("Falló la carga. Se limpiarán solo los registros y archivos creados por esta ejecución.");
  if (insertedIds.length) {
    await supabase.from("game_platforms").delete().in("game_id", insertedIds);
    await supabase.from("games").delete().in("id", insertedIds);
  }
  if (uploadedPaths.length) {
    const { error: cleanupError } = await supabase.storage.from(bucket).remove(uploadedPaths);
    if (cleanupError) console.error("Error limpiando Storage:", cleanupError.message);
  }
  console.error(error.message);
  process.exitCode = 1;
}
