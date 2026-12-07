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
const games = [
  { id: "call-of-duty-modern-warfare-xbox-one", title: "Call of Duty: Modern Warfare", search: "Call of Duty Modern Warfare 2019", studio: "Infinity Ward", genre: "Acción / Shooter", coverUrl: "https://1.bp.blogspot.com/-FWB2-zvA_PY/XbSz7ZdGxQI/AAAAAAADPRI/-bXETqRHDwkml3O2VvkDbPVsA80Ktvv3QCLcBGAsYHQ/s1600/call-of-duty-modern-warfare-2019-game-cover-xbox-one.jpg" },
  { id: "star-wars-squadrons-xbox-one", title: "Star Wars: Squadrons", studio: "Motive Studios", genre: "Acción / Simulación", coverUrl: "https://www.thegamecollection.net/cdn/shop/files/BC_Upload_e9d12842-a9d6-4ab1-9780-4b1c1dff2ee8.png?v=1754318223&width=1500" },
  { id: "lego-the-incredibles-xbox-one", title: "LEGO The Incredibles", studio: "TT Games", genre: "Acción / Aventura", coverUrl: "https://media.gamestop.com/i/gamestop/10160996/LEGO-The-Incredibles---Xbox-One" },
  { id: "halo-the-master-chief-collection-xbox-one", title: "Halo: The Master Chief Collection", studio: "343 Industries", genre: "Acción / Shooter", coverUrl: "https://i5.walmartimages.com/seo/Pre-Owned-Halo-The-Master-Chief-Collection-Xbox-One_13a73005-501d-4b4a-b76f-d320d034b87f.6a87db2168adb284e361c88ba37024ad.jpeg" },
  { id: "rocket-league-xbox-one", title: "Rocket League", studio: "Psyonix", genre: "Deportes / Carreras", coverUrl: "https://cdn.awsli.com.br/2500x2500/1417/1417526/produto/56321219/fef733b8f7.jpg" },
  { id: "call-of-duty-black-ops-7-xbox-one", title: "Call of Duty: Black Ops 7", studio: "Treyarch / Raven Software", genre: "Acción / Shooter", coverUrl: "https://sounds.mx/cdn/shop/files/196388607860.jpg?v=1763754616" },
  { id: "ea-sports-fc-25-xbox-one", title: "EA SPORTS FC 25", studio: "EA Sports", genre: "Deportes / Fútbol", coverUrl: "https://store-images.s-microsoft.com/image/apps.39617.13862251612333050.ec09080a-b13c-432f-96c1-4c1d38bfef9c.b0deca43-6ba3-4ec9-9013-4b1b0763011d?h=1200&q=90&w=800", coverReferer: "https://www.xbox.com/" },
  { id: "gang-beasts-xbox-one", title: "Gang Beasts", studio: "Boneloaf", genre: "Lucha / Fiesta", coverUrl: "https://videogamesplus.ca/cdn/shop/files/71sJfzmziUL._SL1425_1200x1385.jpg?v=1757956002" },
  { id: "gears-of-war-3-xbox-one", title: "Gears of War 3", studio: "Epic Games", genre: "Acción / Shooter", coverUrl: "https://i5.walmartimages.com/seo/Restored-Gears-of-War-3-Xbox-360-Refurbished_8fca61f5-b97c-44ae-b0ad-8bde87184f8f.4f755e37351de1eef80b3519eaaae918.jpeg?odnBg=FFFFFF&odnHeight=580&odnWidth=580" },
  { id: "gears-of-war-4-xbox-one", title: "Gears of War 4", studio: "The Coalition", genre: "Acción / Shooter", coverUrl: "https://media.gamestop.com/i/gamestop/10129006?fmt=auto&h=1200&w=800" },
  { id: "gears-of-war-2-xbox-one", title: "Gears of War 2", studio: "Epic Games", genre: "Acción / Shooter", coverUrl: "https://cdn.awsli.com.br/800x800/1919/1919257/produto/295579204/gearsofwar2-1-v1wqnb8jtv.jpg" },
  { id: "gears-of-war-ultimate-edition-xbox-one", title: "Gears of War: Ultimate Edition", studio: "The Coalition", genre: "Acción / Shooter", coverUrl: "https://www.xboxdynasty.de/images/media/screenshot2/Gears-of-War-Ultimate-Edition_xboxdynasty_1434470305_1.jpg" },
  { id: "ufc-4-xbox-one", title: "EA Sports UFC 4", studio: "EA Vancouver", genre: "Deportes / Lucha", coverUrl: "https://d25-a.sdn.cz/d_25/c_img_gS_P/Nc3ukf.jpeg" },
  { id: "grand-theft-auto-v-xbox-one", title: "Grand Theft Auto V", studio: "Rockstar North", genre: "Acción / Mundo abierto", coverUrl: "https://levelup-spill.no/cdn/shop/files/20250511_001828-Photoroom.png?v=1749137125" },
  { id: "skate-3-xbox-one", title: "Skate 3", studio: "EA Black Box", genre: "Deportes / Skate", coverUrl: "https://i5.walmartimages.ca/images/Enlarge/__8/408/8408.jpg?odnBg=FFFFFF&odnHeight=612&odnWidth=612" },
  { id: "assassins-creed-iv-black-flag-xbox-one", title: "Assassin's Creed IV: Black Flag", studio: "Ubisoft Montreal", genre: "Acción / Aventura", coverUrl: "https://image.ceneostatic.pl/data/products/24733426/i-assassins-creed-iv-black-flag-gra-xbox-one.jpg" },
  { id: "rayman-legends-xbox-one", title: "Rayman Legends", studio: "Ubisoft Montpellier", genre: "Plataformas", coverUrl: "https://images.yampi.me/assets/stores/world-games3/uploads/images/rayman-legends-xbox-xbox-one-653980d2cbe69-large.jpg" },
  { id: "forza-horizon-5-xbox-one", title: "Forza Horizon 5", studio: "Playground Games", genre: "Carreras", coverUrl: "https://lastgamescol.com/cdn/shop/files/FORZAHORIZON5XBOXONE.png?v=1773267878&width=3840" }
];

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
  // Algunas fuentes entregan un lienzo cuadrado con la carátula pequeña en el centro.
  // Recorta únicamente márgenes blancos en imágenes casi cuadradas antes de normalizar.
  let source = sharp(bytes, { failOn: "none" }).rotate();
  const ratio = metadata.width / metadata.height;
  source = source.trim({ background: { r: 255, g: 255, b: 255 }, threshold: 24 });
  const output = await source
    .resize({ width: 600, height: 900, fit: "contain", background: "#F2F4F2", withoutEnlargement: true })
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
      if (refreshExisting) pending.push(game);
      else console.log("Ya existe, se omite: " + game.title);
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
