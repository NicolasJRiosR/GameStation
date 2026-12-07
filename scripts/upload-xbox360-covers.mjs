import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

// Carga credenciales locales sin incluirlas en el repositorio.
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
const platform = { id: 7, name: "Xbox 360", folder: "xbox-360" };
const artworkRepository = "https://raw.githubusercontent.com/Element18592/360-Game-Art/main/Games";
const maxBytes = 15 * 1024 * 1024;

// Los Title ID identifican inequívocamente cada juego y su carpeta de carátula.
const games = [
  { id: "assassins-creed-xbox-360", title: "Assassin's Creed", titleId: "555307D4", studio: "Ubisoft Montreal", genre: "Acción / Aventura" },
  { id: "assassins-creed-ii-xbox-360", title: "Assassin's Creed II", titleId: "5553083B", studio: "Ubisoft Montreal", genre: "Acción / Aventura" },
  { id: "blur-xbox-360", title: "Blur", titleId: "41560845", studio: "Bizarre Creations", genre: "Carreras" },
  { id: "call-of-duty-black-ops-xbox-360", title: "Call of Duty: Black Ops", titleId: "41560855", studio: "Treyarch", genre: "Acción / Shooter" },
  { id: "call-of-duty-black-ops-ii-xbox-360", title: "Call of Duty: Black Ops II", titleId: "415608C3", studio: "Treyarch", genre: "Acción / Shooter" },
  { id: "crash-mind-over-mutant-xbox-360", title: "Crash: Mind over Mutant", titleId: "565507FA", studio: "Radical Entertainment", genre: "Plataformas / Acción" },
  { id: "crash-of-the-titans-xbox-360", title: "Crash of the Titans", titleId: "565507E4", studio: "Radical Entertainment", genre: "Plataformas / Acción" },
  { id: "dragon-ball-z-budokai-hd-collection-xbox-360", title: "Dragon Ball Z: Budokai HD Collection", titleId: "4E4D0856", studio: "Dimps", genre: "Lucha" },
  { id: "crysis-3-xbox-360", title: "Crysis 3", titleId: "4541098E", studio: "Crytek", genre: "Acción / Shooter" },
  { id: "dantes-inferno-xbox-360", title: "Dante's Inferno", titleId: "454108CF", studio: "Visceral Games", genre: "Acción" },
  { id: "darksiders-ii-xbox-360", title: "Darksiders II", titleId: "54510896", studio: "Vigil Games", genre: "Acción / Aventura" },
  { id: "dark-souls-ii-xbox-360", title: "Dark Souls II", titleId: "465307E4", studio: "FromSoftware", genre: "RPG / Acción" },
  { id: "fifa-19-xbox-360", title: "FIFA 19: Legacy Edition", titleId: "454109F9", studio: "EA Vancouver", genre: "Deportes / Fútbol" },
  { id: "fifa-street-xbox-360", title: "FIFA Street", titleId: "4541097B", studio: "EA Canada", genre: "Deportes / Fútbol" },
  { id: "far-cry-4-xbox-360", title: "Far Cry 4", titleId: "555308CA", studio: "Ubisoft Montreal", genre: "Acción / Aventura" },
  { id: "gears-of-war-xbox-360", title: "Gears of War", titleId: "4D5307D5", studio: "Epic Games", genre: "Acción / Shooter" },
  { id: "gears-of-war-2-xbox-360", title: "Gears of War 2", titleId: "4D53082D", studio: "Epic Games", genre: "Acción / Shooter" },
  { id: "gears-of-war-judgment-xbox-360", title: "Gears of War: Judgment", titleId: "4D530A26", studio: "Epic Games / People Can Fly", genre: "Acción / Shooter" },
  { id: "grand-theft-auto-v-xbox-360", title: "Grand Theft Auto V", titleId: "545408A7", studio: "Rockstar North", genre: "Acción / Mundo abierto" },
  { id: "halo-2-xbox-360", title: "Halo 2", titleId: "4D530064", studio: "Bungie", genre: "Acción / Shooter" },
  { id: "halo-3-xbox-360", title: "Halo 3", titleId: "4D5307E6", studio: "Bungie", genre: "Acción / Shooter" },
  { id: "halo-4-xbox-360", title: "Halo 4", titleId: "4D530919", studio: "343 Industries", genre: "Acción / Shooter" },
  { id: "injustice-gods-among-us-xbox-360", title: "Injustice: Gods Among Us", titleId: "57520829", studio: "NetherRealm Studios", genre: "Lucha" },
  { id: "mortal-kombat-komplete-edition-xbox-360", title: "Mortal Kombat: Komplete Edition", titleId: "575207FD", studio: "NetherRealm Studios", genre: "Lucha" },
  { id: "rayman-origins-xbox-360", title: "Rayman Origins", titleId: "55530884", studio: "Ubisoft Montpellier", genre: "Plataformas" },
  { id: "red-dead-redemption-xbox-360", title: "Red Dead Redemption", titleId: "5454082B", studio: "Rockstar San Diego", genre: "Acción / Mundo abierto" },
  { id: "resident-evil-5-xbox-360", title: "Resident Evil 5", titleId: "434307D4", studio: "Capcom", genre: "Terror / Acción" },
  { id: "resident-evil-revelations-xbox-360", title: "Resident Evil: Revelations", titleId: "43430833", studio: "Capcom", genre: "Terror / Acción" },
  { id: "army-of-two-devils-cartel-xbox-360", title: "Army of Two: The Devil's Cartel", titleId: "454109AB", studio: "Visceral Games", genre: "Acción / Shooter" },
  { id: "army-of-two-40th-day-xbox-360", title: "Army of Two: The 40th Day", titleId: "454108D8", studio: "EA Montreal", genre: "Acción / Shooter" }
];

const headers = {
  "User-Agent": "GameStation-cover-uploader/1.0",
  "Accept": "image/jpeg,image/*;q=0.9,*/*;q=0.8"
};

async function fetchCover(game) {
  const url = `${artworkRepository}/${game.titleId.toLowerCase()}/cover.jpg`;
  const response = await fetch(url, { headers, redirect: "follow" });
  if (!response.ok) throw new Error(`HTTP ${response.status} al descargar ${url}`);

  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > maxBytes) {
    throw new Error(`Tamaño no válido para la carátula de ${game.title}.`);
  }

  const metadata = await sharp(bytes, { failOn: "none" }).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error(`El archivo de ${game.title} no es una imagen válida.`);
  }
  if (metadata.height <= metadata.width) {
    throw new Error(`La imagen de ${game.title} no tiene formato vertical (${metadata.width}x${metadata.height}).`);
  }

  // Mantiene la carátula completa, sin recortarla ni estirarla.
  const output = await sharp(bytes, { failOn: "none" })
    .rotate()
    .resize({ width: 600, height: 900, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 86, effort: 5, smartSubsample: true })
    .toBuffer();

  return { game, output, width: metadata.width, height: metadata.height, sourceUrl: url };
}

async function assertNoDuplicates() {
  const ids = games.map((game) => game.id);
  const titles = games.map((game) => game.title);
  const [{ data: byId, error: idError }, { data: byTitle, error: titleError }] = await Promise.all([
    supabase.from("games").select("id,title,platform,cover_image").in("id", ids),
    supabase.from("games").select("id,title,platform,cover_image").in("title", titles)
  ]);
  if (idError) throw idError;
  if (titleError) throw titleError;

  const existingById = new Map((byId || []).map((game) => [game.id, game]));
  const pending = [];
  const alreadyComplete = [];

  for (const game of gamesToUpload) {
    const sameId = existingById.get(game.id);
    const sameTitle = (byTitle || []).filter((row) => row.title === game.title);

    if (sameId) {
      if (sameId.title !== game.title || sameId.platform !== platform.name) {
        throw new Error(`El identificador ${game.id} ya existe con datos diferentes. No se modificó nada.`);
      }
      if (!sameId.cover_image) {
        throw new Error(`El juego ${game.title} ya existe, pero no tiene carátula. No se modificó nada.`);
      }
      if (sameTitle.some((row) => row.id !== game.id)) {
        throw new Error(`Hay otro registro con el título ${game.title}. No se modificó nada.`);
      }
      alreadyComplete.push(game);
      continue;
    }

    if (sameTitle.length) {
      throw new Error(`El título ${game.title} ya existe con otro identificador. No se modificó nada.`);
    }
    pending.push(game);
  }

  if (alreadyComplete.length) {
    const existingIds = alreadyComplete.map((game) => game.id);
    const { data: relations, error: relationError } = await supabase
      .from("game_platforms").select("game_id,platform_id").in("game_id", existingIds);
    if (relationError) throw relationError;

    const linkedIds = new Set((relations || [])
      .filter((relation) => relation.platform_id === platform.id)
      .map((relation) => relation.game_id));
    const missingRelations = existingIds.filter((id) => !linkedIds.has(id));
    if (missingRelations.length) {
      throw new Error("Hay juegos existentes sin relación Xbox 360: " + missingRelations.join(", ") + ". No se modificó nada.");
    }
    console.log(`Se omiten ${alreadyComplete.length} juegos que ya están completos en Supabase.`);
  }

  const { data: platformRow, error: platformError } = await supabase
    .from("platforms").select("id,name").eq("id", platform.id).maybeSingle();
  if (platformError) throw platformError;
  if (!platformRow || platformRow.name !== platform.name) {
    throw new Error("No coincide la plataforma Xbox 360 (ID 7); no se modificó nada.");
  }

  if (!pending.length) {
    console.log("No hay juegos nuevos pendientes de cargar.");
  }
  return pending;
}

const uploadedPaths = [];
const insertedIds = [];

try {
  const gamesToUpload = await assertNoDuplicates();

  console.log(`Descargando y validando las ${gamesToUpload.length} carátulas de Xbox 360...`);
  const prepared = [];
  for (const game of gamesToUpload) {
    console.log(`Descargando: ${game.title}`);
    const item = await fetchCover(game);
    prepared.push(item);
    console.log(`Carátula validada: ${item.width}x${item.height} → ${(item.output.length / 1024).toFixed(0)} KB WebP`);
  }

  // Se cargan todas las imágenes antes de crear registros en la base de datos.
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

  const relations = gamesToUpload.map((game) => ({ game_id: game.id, platform_id: platform.id }));
  const { error: relationError } = await supabase.from("game_platforms").insert(relations);
  if (relationError) throw relationError;

  const { data: verified, error: verifyError } = await supabase
    .from("games").select("id,title,cover_image").in("id", insertedIds);
  if (verifyError) throw verifyError;
  if (verified?.length !== gamesToUpload.length || verified.some((row) => !row.cover_image)) {
    throw new Error(`La verificación final no encontró los ${gamesToUpload.length} juegos con carátula.`);
  }

  console.log(`\nCarga completada: ${gamesToUpload.length} juegos y ${gamesToUpload.length} carátulas verificadas en Supabase.`);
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
