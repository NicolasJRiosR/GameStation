import { existsSync, readFileSync } from "node:fs";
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
const refreshExisting = process.argv.includes("--refresh-covers");

// Lista exclusiva de Xbox One. Los títulos que existan en otra consola usan IDs independientes.
const allGames = [
  { id: "call-of-duty-modern-warfare-xbox-one", title: "Call of Duty: Modern Warfare", search: "Call of Duty Modern Warfare 2019", studio: "Infinity Ward", genre: "Acción / Shooter", coverUrl: "https://cdn2.steamgriddb.com/grid/3dd8c380b8591b874418e08d96791ad4.png" },
  { id: "star-wars-squadrons-xbox-one", title: "Star Wars: Squadrons", studio: "Motive Studios", genre: "Acción / Simulación", coverUrl: "https://www.thegamecollection.net/cdn/shop/files/BC_Upload_e9d12842-a9d6-4ab1-9780-4b1c1dff2ee8.png?v=1754318223&width=1500" },
  { id: "lego-the-incredibles-xbox-one", title: "LEGO The Incredibles", studio: "TT Games", genre: "Acción / Aventura", coverUrl: "https://cdn.mobygames.com/d74880f2-ab5e-11ed-b6d6-02420a000150.png" },
  { id: "halo-the-master-chief-collection-xbox-one", title: "Halo: The Master Chief Collection", studio: "343 Industries", genre: "Acción / Shooter", coverUrl: "https://m.media-amazon.com/images/M/MV5BODQ0NTRiYTYtNDY0NC00NTNiLWEyNjUtOWUzOTUxOTM3NTY2XkEyXkFqcGc%40._V1_.jpg" },
  { id: "rocket-league-xbox-one", title: "Rocket League", studio: "Psyonix", genre: "Deportes / Carreras", coverUrl: "https://media.senscritique.com/media/000019772096/source_big/Rocket_League.jpg" },
  { id: "call-of-duty-black-ops-7-xbox-one", title: "Call of Duty: Black Ops 7", studio: "Treyarch / Raven Software", genre: "Acción / Shooter", coverUrl: "https://static.actugaming.net/media/2025/06/call-of-duty-black-ops-7-jaquette.jpg" },
  { id: "ea-sports-fc-25-xbox-one", title: "EA SPORTS FC 25", studio: "EA Sports", genre: "Deportes / Fútbol", coverUrl: "https://www.game.co.uk/images/imgzoom/92/92832772_xxl.jpg" },
  { id: "gang-beasts-xbox-one", title: "Gang Beasts", studio: "Boneloaf", genre: "Lucha / Fiesta", coverUrl: "https://m.media-amazon.com/images/M/MV5BM2RhM2JhMTgtNzM1ZS00NjJkLThkMzAtMjgyYTMzZWFmM2NhXkEyXkFqcGc%40._V1_FMjpg_UX1000_.jpg" },
  { id: "gears-of-war-3-xbox-one", title: "Gears of War 3", studio: "Epic Games", genre: "Acción / Shooter", coverUrl: "https://cdn.gearsofwar.com/gearsofwar/sites/9/2020/02/gears-of-war-3-2000x2000-5e47127092b79-1024x1024.jpg" },
  { id: "gears-of-war-4-xbox-one", title: "Gears of War 4", studio: "The Coalition", genre: "Acción / Shooter", coverUrl: "https://store-images.s-microsoft.com/image/apps.11650.13510798887356280.235dc311-b50e-403c-af16-ceffcc2c2399.99b85445-285f-4bc9-a0ec-53e5c36b1ae3" },
  { id: "gears-of-war-2-xbox-one", title: "Gears of War 2", studio: "Epic Games", genre: "Acción / Shooter", coverUrl: "https://uvejuegos.com/img/caratulas/24890/GOW2%20boxshot.jpg" },
  { id: "gears-of-war-ultimate-edition-xbox-one", title: "Gears of War: Ultimate Edition", studio: "The Coalition", genre: "Acción / Shooter", coverUrl: "https://img.opencritic.com/game/1502/o/uMRFhIn1.jpg" },
  { id: "ufc-4-xbox-one", title: "EA Sports UFC 4", studio: "EA Vancouver", genre: "Deportes / Lucha", coverUrl: "https://image.api.playstation.com/vulcan/ap/rnd/202304/1709/d7cdecd137b89048c25f8a08c9a537792be5d3afec03002a.png" },
  { id: "grand-theft-auto-v-xbox-one", title: "Grand Theft Auto V", studio: "Rockstar North", genre: "Acción / Mundo abierto", coverUrl: "https://cdn.awsli.com.br/2500x2500/1563/1563902/produto/231807038/gta-5-premium-edition-pc-steam-offline-1efnojx6ns.jpg" },
  { id: "skate-3-xbox-one", title: "Skate 3", studio: "EA Black Box", genre: "Deportes / Skate", coverUrl: "https://images.tcdn.com.br/img/img_prod/1087887/jogo_skate_3_xbox_360_midia_fisica_usado_845_1_540a8f4ce4a23260d18a98f3a9d29e03.jpg" },
  { id: "assassins-creed-iv-black-flag-xbox-one", title: "Assassin's Creed IV: Black Flag", studio: "Ubisoft Montreal", genre: "Acción / Aventura", coverUrl: "https://cdn.awsli.com.br/2500x2500/53/53761/produto/12949063/8f0715965c.jpg" },
  { id: "rayman-legends-xbox-one", title: "Rayman Legends", studio: "Ubisoft Montpellier", genre: "Plataformas", coverUrl: "https://assetsio.gnwcdn.com/co3ma8.jpg?auto=webp&fit=bounds&format=jpg&height=2048&quality=85&width=2048" },
  { id: "forza-horizon-5-xbox-one", title: "Forza Horizon 5", studio: "Playground Games", genre: "Carreras", coverUrl: "https://cdn2.steamgriddb.com/grid/d13f4b6ec63ad5d93e45632e59967beb.jpg" }
];

const onlyArg = process.argv.find((arg) => arg.startsWith("--only="));
const onlyIds = onlyArg
  ? onlyArg.slice("--only=".length).split(",").map((id) => id.trim()).filter(Boolean)
  : null;
if (onlyIds) {
  const unknownIds = onlyIds.filter((id) => !allGames.some((game) => game.id === id));
  if (unknownIds.length) {
    console.error("IDs no reconocidos en --only: " + unknownIds.join(", "));
    process.exit(1);
  }
}
const games = onlyIds ? allGames.filter((game) => onlyIds.includes(game.id)) : allGames;
if (onlyIds) console.log("Modo selectivo: solo se procesarán " + games.map((game) => game.title).join(", "));

async function downloadCover(game) {
  if (!game.coverUrl) throw new Error("No hay una fuente de carátula para " + game.title + ".");
  const response = await fetch(game.coverUrl, {
    headers: { "User-Agent": "Mozilla/5.0 GameStation cover importer", ...(game.coverReferer ? { "Referer": game.coverReferer } : {}) },
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error("No se pudo descargar la carátula de " + game.title + " (HTTP " + response.status + ").");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > maxBytes) throw new Error("Tamaño de imagen no válido para " + game.title + ".");
  const metadata = await sharp(bytes, { failOn: "none" }).metadata();
  if (!metadata.width || !metadata.height) throw new Error("El archivo descargado no es una imagen válida para " + game.title + ".");
  // Algunas fuentes entregan un lienzo casi cuadrado con la carátula vertical pequeña en el centro.
  // Solo intentamos quitar el marco blanco en ese tipo de archivos; no recortamos portadas verticales.
  let source = sharp(bytes, { failOn: "none" }).rotate();
  const ratio = metadata.width / metadata.height;
  if (ratio >= 0.82 && ratio <= 1.22) {
    source = source.trim({ background: { r: 255, g: 255, b: 255 }, threshold: 40 });
  }

  // "contain" conserva la portada completa y evita cortar textos, logos o personajes en los bordes.
  const output = await source
    .resize({
      width: 600,
      height: 900,
      fit: "contain",
      background: { r: 255, g: 255, b: 255, alpha: 1 },
      withoutEnlargement: false
    })
    .webp({ quality: 90, effort: 6, smartSubsample: true }).toBuffer();
  return { game, output, width: metadata.width, height: metadata.height };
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
      if (refreshExisting && game.id !== "ea-sports-fc-25-xbox-one") pending.push(game);
      else console.log("Ya existe, se omite: " + game.title + (game.id === "ea-sports-fc-25-xbox-one" ? " (carátula conservada)" : ""));
    } else {
      pending.push(game);
    }
  }
  return pending;
}

const uploadedPaths = [];
const insertedIds = [];
const previousCoverUrls = new Map();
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

  if (refreshExisting) {
    const { data: previousRows, error: previousError } = await supabase.from("games")
      .select("id,cover_image").in("id", pending.map((game) => game.id));
    if (previousError) throw previousError;
    for (const row of previousRows || []) previousCoverUrls.set(row.id, row.cover_image);
    if (previousCoverUrls.size !== pending.length) throw new Error("No se pudieron respaldar todas las carátulas anteriores; no se actualizará nada.");
  }

  for (const item of prepared) {
    const path = platform.folder + "/" + item.game.id + (refreshExisting ? "-verified" : "") + ".webp";
    const { error } = await supabase.storage.from(bucket).upload(path, item.output, {
      contentType: "image/webp", cacheControl: "31536000", upsert: refreshExisting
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
  if (refreshExisting) {
    for (const row of rows) {
      const { error } = await supabase.from("games").update({ cover_image: row.cover_image }).eq("id", row.id);
      if (error) throw error;
    }
  } else {
    const { error: insertError } = await supabase.from("games").insert(rows);
    if (insertError) throw insertError;
    insertedIds.push(...rows.map((row) => row.id));
    const links = pending.map((game) => ({ game_id: game.id, platform_id: platform.id }));
    const { error: linksError } = await supabase.from("game_platforms").insert(links);
    if (linksError) throw linksError;
  }

  const verificationIds = refreshExisting ? pending.map((game) => game.id) : insertedIds;
  const { data: verified, error: verifyError } = await supabase.from("games")
    .select("id,title,cover_image").in("id", verificationIds);
  if (verifyError) throw verifyError;
  if (verified?.length !== pending.length || verified.some((row) => !row.cover_image)) {
    throw new Error("La verificación final no encontró todos los juegos con carátula.");
  }
  console.log((refreshExisting ? "Actualización completada: " : "Carga completada: ") + pending.length + " juegos Xbox One con carátulas verificadas.");
  for (const row of verified) console.log("OK: " + row.title);
} catch (error) {
  console.error(refreshExisting
    ? "Falló la actualización. Se restaurarán las URLs anteriores y se limpiarán los archivos nuevos."
    : "Falló la carga. Se limpiarán solo los registros y archivos creados por esta ejecución.");
  if (refreshExisting && previousCoverUrls.size) {
    for (const [id, cover_image] of previousCoverUrls) {
      const { error: restoreError } = await supabase.from("games").update({ cover_image }).eq("id", id);
      if (restoreError) console.error("No se pudo restaurar la carátula anterior de " + id + ": " + restoreError.message);
    }
  }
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
