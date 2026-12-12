import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const bucket = "game-images";
const maxBytes = 20 * 1024 * 1024;
const args = process.argv.slice(2);
const argValue = (name) => args.find((arg) => arg.startsWith(name + "="))?.slice(name.length + 1);
const manifestPath = argValue("--manifest");
const refreshExisting = args.includes("--refresh-covers");
const dryRun = args.includes("--dry-run");
const onlyIds = argValue("--only")?.split(",").map((id) => id.trim()).filter(Boolean);

function loadLocalEnv() {
  const file = resolve(".env.local");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    process.env[match[1]] = value;
  }
}
loadLocalEnv();

const supabaseUrl = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !secretKey) {
  throw new Error("Faltan SUPABASE_URL y SUPABASE_SECRET_KEY en .env.local. No se realizó ningún cambio.");
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const ps2Preset = {
  platform: { slug: "playstation-2", folder: "playstation-2" },
  games: [
    { id: "metal-slug-anthology", title: "Metal Slug Anthology", studio: "SNK", genre: "Acción / Run and gun", coverUrl: "https://images.launchbox-app.com/c3fdf0f7-9325-4683-b06e-341e42f00acd.jpg" },
    { id: "metal-gear-solid-3", title: "Metal Gear Solid 3: Snake Eater", studio: "Konami", genre: "Acción / Sigilo", coverUrl: "https://down-br.img.susercontent.com/file/d8f8cf71801a78f1c0cb754a0ba1c877" },
    { id: "silent-hill-3", title: "Silent Hill 3", studio: "Konami Computer Entertainment Tokyo", genre: "Survival horror", coverUrl: "https://images.launchbox-app.com/e33b99b5-520d-420a-9ae5-5d17e327b31c.png" },
    { id: "shadow-of-the-colossus", title: "Shadow of the Colossus", studio: "Team Ico", genre: "Aventura / Acción", coverUrl: "https://down-br.img.susercontent.com/file/318966b21cdc4772a0b0702100c5e3e7" },
    { id: "naruto-ultimate-ninja-4", title: "Naruto Shippuden: Ultimate Ninja 4", studio: "CyberConnect2", genre: "Lucha", coverUrl: "https://images.launchbox-app.com/f86e736b-666c-4065-82ec-4b9428c7c82a.jpg" },
    { id: "black", title: "Black", studio: "Criterion Games", genre: "Disparos en primera persona", coverUrl: "https://images.launchbox-app.com/8f6d5b2a-438e-4318-b983-62ec58e8208c.jpg" },
    { id: "guitar-hero-iii", title: "Guitar Hero III: Legends of Rock", studio: "Neversoft", genre: "Música", coverUrl: "https://images.launchbox-app.com/eeb2d4fc-0eef-4138-8714-0e236e317052.jpg" },
    { id: "lego-batman", title: "LEGO Batman: The Videogame", studio: "Traveller's Tales", genre: "Acción / Aventura", coverUrl: "https://i5.walmartimages.com/asr/17c1cdc6-20ee-49a3-b765-28833dd13a3a.8e32c6ed763abfdba37d06b7dda1f361.jpeg?odnBg=FFFFFF&odnHeight=768&odnWidth=768" },
    { id: "god-of-war-ii", title: "God of War II", studio: "Santa Monica Studio", genre: "Acción / Aventura", coverUrl: "https://www.konzolko.si/image/catalog/f/god-of-war-2-ps2-rabljeno.jpg" },
    { id: "grand-theft-auto-san-andreas", title: "Grand Theft Auto: San Andreas", studio: "Rockstar North", genre: "Acción / Mundo abierto", coverUrl: "https://images.tcdn.com.br/img/img_prod/684553/grand_theft_auto_san_andreas_gta_san_andreas_ps2_8727_1_c8bf44b370cfee984431bf6ca67a4d8f.jpg" },
    { id: "crash-mind-over-mutant", title: "Crash: Mind Over Mutant", studio: "Radical Entertainment", genre: "Plataformas / Acción", coverUrl: "https://i5.walmartimages.com/seo/Crash-Bandicoot-Mind-Over-Mutant-PlayStation-2_8e7aade9-711c-4a59-a6c1-cb8d8d6a32f6.a68124406f0abfd72c1b5feb9d5b2442.jpeg?odnBg=FFFFFF&odnHeight=768&odnWidth=768" },
    { id: "wolfenstein-operation-resurrection", title: "Wolfenstein: Operation Resurrection", studio: "Nerve Software", genre: "Disparos en primera persona", coverUrl: "https://images.launchbox-app.com/r2_9b6a4f46-9008-4205-a4b9-9fa03ed9f87a.png" },
    { id: "prince-of-persia-sands-of-time", title: "Prince of Persia: The Sands of Time", studio: "Ubisoft Montreal", genre: "Acción / Aventura", coverUrl: "https://images.launchbox-app.com/dc45e88c-da7d-452b-9748-94801a9b3801.jpg" },
    { id: "tekken-5", title: "Tekken 5", studio: "Namco", genre: "Lucha", coverUrl: "https://images.launchbox-app.com/0530914b-47de-4417-98ec-38c42ec111e9.jpg" },
    { id: "mafia", title: "Mafia", studio: "Illusion Softworks", genre: "Acción / Aventura", coverUrl: "https://images.launchbox-app.com/b09fefce-1536-4f09-86a2-ea18c7ad7aeb.jpg" }
  ]
};


const ps5Preset = {
  platform: { slug: "playstation-5", folder: "playstation-5" },
  games: [
    { id: "grand-theft-auto-vi", title: "Grand Theft Auto VI", studio: "Rockstar North", genre: "Acción / Mundo abierto", coverUrl: "https://www.gtavice.net/images/grand-theft-auto-vi-official-cover-art-hi-res.jpg", fallbackUrls: ["https://www.igrandtheftauto.com/gta6/images/gta-6-official-cover-art-portrait"] },
    { id: "ea-sports-fc-27", title: "EA SPORTS FC 27", studio: "EA Vancouver / EA Romania", genre: "Deportes / Fútbol", coverUrl: "https://i.ebayimg.com/images/g/Y6cAAeSw2G9qmviA/s-l500.png" },
    { id: "assassins-creed-shadows", title: "Assassin's Creed Shadows", studio: "Ubisoft Quebec", genre: "Acción / Aventura", coverUrl: "https://ggforums.com/api/community/media/b2c89aa1-803f-421b-8d05-62ecad9e2065.webp?download=1" },
    { id: "battlefield-6", title: "Battlefield 6", studio: "DICE", genre: "Acción / Shooter", coverUrl: "https://4kwallpapers.com/images/wallpapers/battlefield-6-1080x1920-25716.jpg", fallbackUrls: ["https://www.gamewallpapers.com/viewwallpaper.php?mobiletall=1&nummer=01&titel=Battlefield+6&wallpaper=wallpaper_battlefield_6_01"] },
    { id: "dragon-ball-sparking-zero", title: "Dragon Ball: Sparking! ZERO", studio: "Spike Chunsoft", genre: "Lucha", coverUrl: "https://static.zerochan.net/Dragon.Ball%3A.Sparking%21.ZERO.full.4358662.jpg" },
    { id: "sekiro-shadows-die-twice", title: "Sekiro: Shadows Die Twice", studio: "FromSoftware", genre: "Acción / Aventura", description: "Versión de PlayStation 4 compatible con PlayStation 5 mediante retrocompatibilidad.", coverUrl: "https://www.ixpap.com/images/2024/03/Sekiro-Wallpaper-8.jpg" },
    { id: "red-dead-redemption-2", title: "Red Dead Redemption 2", studio: "Rockstar Games", genre: "Acción / Aventura", description: "Versión de PlayStation 4 compatible con PlayStation 5 mediante retrocompatibilidad.", coverUrl: "https://www.ireddead.com/content/images/red-dead-redemption-2-box-art-1280x1580.jpg" },
    { id: "fortnite", title: "Fortnite", studio: "Epic Games", genre: "Battle Royale / Acción", coverUrl: "https://www.mordeo.org/files/uploads/2018/04/Fortnite-Battle-Royale-HD-Mobile-Wallpaper.jpg", fallbackUrls: ["https://www.ixpap.com/images/2024/03/Fortnite-Wallpaper-1.jpg"] }
  ]
};

async function collectManifest() {
  if (args.includes("--ps2")) return ps2Preset;
  if (args.includes("--ps5")) return ps5Preset;
  if (manifestPath) {
    const absolutePath = resolve(manifestPath);
    if (!existsSync(absolutePath)) {
      throw new Error("No existe el archivo indicado: " + absolutePath + ". Ejecuta 'npm run upload:games' para usar el modo interactivo.");
    }
    return JSON.parse(readFileSync(absolutePath, "utf8"));
  }

  const { data: platforms, error } = await supabase.from("platforms")
    .select("id,name,slug").order("name");
  if (error) throw error;
  if (!platforms?.length) throw new Error("No se encontraron consolas en la tabla platforms.");

  const rl = createInterface({ input, output });
  const ask = async (question) => (await rl.question(question)).trim();
  try {
    console.log("\n=== GameStation | Carga de juegos ===");
    console.log("Selecciona la consola:");
    platforms.forEach((platform, index) => {
      console.log(`  ${index + 1}. ${platform.name}`);
    });

    const choice = Number(await ask("\nNúmero de consola: "));
    if (!Number.isInteger(choice) || choice < 1 || choice > platforms.length) {
      throw new Error("Selección de consola no válida.");
    }
    const platform = platforms[choice - 1];
    const games = [];

    while (true) {
      console.log(`\n--- Juego ${games.length + 1} | ${platform.name} ---`);
      const title = await ask("Nombre del juego: ");
      if (!title) {
        if (!games.length) throw new Error("Debes introducir al menos un juego.");
        break;
      }
      const idInput = await ask("ID (Enter para generarlo automáticamente): ");
      const id = idInput || title.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const studio = await ask("Estudio/desarrollador: ");
      const genre = await ask("Género: ");
      const coverUrl = await ask("URL HTTPS de la carátula: ");
      games.push({ id, title, studio, genre, coverUrl });

      const another = (await ask("\n¿Agregar otro juego? (s/n): ")).toLowerCase();
      if (!["s", "si", "sí", "y", "yes"].includes(another)) break;
    }

    return { platform: { slug: platform.slug, folder: platform.slug }, games };
  } finally {
    rl.close();
  }
}

function validateManifest(manifest) {
  if (!manifest.platform?.slug || !Array.isArray(manifest.games) || !manifest.games.length) {
    throw new Error("Debes seleccionar una consola e introducir al menos un juego.");
  }
  const ids = new Set();
  for (const game of manifest.games) {
    for (const key of ["id", "title", "studio", "genre", "coverUrl"]) {
      if (!game[key] || typeof game[key] !== "string") {
        throw new Error("Cada juego requiere id, title, studio, genre y coverUrl. Revisa: " + (game.title || game.id || "juego sin nombre"));
      }
    }
    if (ids.has(game.id)) throw new Error("ID repetido: " + game.id);
    ids.add(game.id);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(game.id)) {
      throw new Error("ID no válido: " + game.id + ". Usa minúsculas, números y guiones.");
    }
    let url;
    try { url = new URL(game.coverUrl); } catch { throw new Error("URL de carátula no válida: " + game.title); }
    if (url.protocol !== "https:") throw new Error("La carátula debe usar HTTPS: " + game.title);
  }
}

async function prepareCover(game, platformSlug) {
  const candidates = [game.coverUrl, ...(game.fallbackUrls || [])].filter(Boolean);
  const failures = [];
  let input;
  let metadata;
  let selectedUrl;
  for (const url of candidates) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 GameStation-cover-uploader/3.0", ...(game.referer ? { Referer: game.referer } : {}) },
        signal: AbortSignal.timeout(30000)
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const candidate = Buffer.from(await response.arrayBuffer());
      if (!candidate.length || candidate.length > maxBytes) throw new Error("tamaño de archivo no válido");
      const candidateMeta = await sharp(candidate, { failOn: "none" }).metadata();
      if (!candidateMeta.width || !candidateMeta.height) throw new Error("el archivo no es una imagen válida");
      const portraitRatio = candidateMeta.width / candidateMeta.height;
      if (portraitRatio >= 0.98) throw new Error("la imagen no es vertical (" + candidateMeta.width + "x" + candidateMeta.height + ")");
      input = candidate;
      metadata = candidateMeta;
      selectedUrl = url;
      break;
    } catch (error) {
      failures.push(url + " → " + error.message);
    }
  }
  if (!input) throw new Error("No se pudo descargar una imagen vertical para " + game.title + ". Fuentes probadas: " + failures.join(" | "));
  console.log("Fuente elegida: " + selectedUrl);
  

  // Recorta únicamente los márgenes blancos conectados al borde de la imagen.
  // Se aplica también a fuentes verticales: antes solo se intentaba con imágenes casi cuadradas.
  if (game.trimWhite !== false) {
    source = source.trim({
      background: { r: 255, g: 255, b: 255 },
      threshold: 22,
      lineArt: false
    });
  }

  // Mantiene la proporción de cada carátula y usa el fondo propio de la consola.
  // PS5: blanco frío para evitar bandas azules; PS2: azul marino.
  const isPS5 = String(platformSlug).toLowerCase().includes("playstation-5");
  const coverBackground = isPS5
    ? { r: 244, g: 248, b: 255, alpha: 1 }
    : { r: 16, g: 30, b: 70, alpha: 1 };
  const output = await source.resize({
    width: 600, height: 900, fit: "contain",
    background: coverBackground
  }).webp({ quality: 90, effort: 6, smartSubsample: true }).toBuffer();
  const resultMeta = await sharp(output).metadata();
  if (resultMeta.format !== "webp" || resultMeta.width !== 600 || resultMeta.height !== 900) {
    throw new Error("La conversión WebP no produjo el formato esperado: " + game.title);
  }
  return { game, output, width: metadata.width, height: metadata.height };
}

async function main() {
  const manifest = await collectManifest();
  if (onlyIds?.length) {
    const availableIds = new Set(manifest.games.map((game) => game.id));
    const missingIds = onlyIds.filter((id) => !availableIds.has(id));
    if (missingIds.length) throw new Error("IDs no encontrados en el manifiesto: " + missingIds.join(", "));
    manifest.games = manifest.games.filter((game) => onlyIds.includes(game.id));
  }
  validateManifest(manifest);
  const platformSlug = String(manifest.platform.slug).trim();
  const platformFolder = String(manifest.platform.folder || platformSlug).trim();
  const games = manifest.games;

  const { data: platform, error: platformError } = await supabase.from("platforms")
    .select("id,name,slug").eq("slug", platformSlug).maybeSingle();
  if (platformError) throw platformError;
  if (!platform) throw new Error("No existe la consola con slug: " + platformSlug);

  const gameIds = games.map((game) => game.id);
  const titles = games.map((game) => game.title);
  const [{ data: byId, error: idError }, { data: byTitle, error: titleError }] = await Promise.all([
    supabase.from("games").select("id,title,platform,cover_image").in("id", gameIds),
    supabase.from("games").select("id,title,platform,cover_image").in("title", titles)
  ]);
  if (idError) throw idError;
  if (titleError) throw titleError;
  const { data: relations, error: relationError } = await supabase.from("game_platforms")
    .select("game_id,platform_id").in("game_id", gameIds);
  if (relationError) throw relationError;

  const existingById = new Map((byId || []).map((row) => [row.id, row]));
  const linkedIds = new Set((relations || []).filter((row) => row.platform_id === platform.id).map((row) => row.game_id));
  const pending = [];
  for (const game of games) {
    const row = existingById.get(game.id);
    const duplicateTitle = (byTitle || []).find((item) => item.title === game.title && item.id !== game.id);
    if (duplicateTitle) throw new Error("Ya existe otro registro con el título '" + game.title + "' (" + duplicateTitle.id + ").");
    if (row) {
      if (row.title !== game.title || row.platform !== platform.name || !linkedIds.has(game.id)) {
        throw new Error("El registro existente no coincide con la consola o está incompleto: " + game.id);
      }
      if (refreshExisting) pending.push(game);
      else console.log("OMITIDO (ya existe): " + game.title);
    } else {
      pending.push(game);
    }
  }
  if (!pending.length) {
    console.log("No hay juegos pendientes. No se modificó Supabase.");
    return;
  }

  console.log("Consola: " + platform.name + " | Juegos por procesar: " + pending.length);
  const prepared = [];
  for (const game of pending) {
    console.log("Validando carátula: " + game.title);
    const item = await prepareCover(game, platformSlug);
    prepared.push(item);
    console.log("OK " + item.width + "x" + item.height + " → " + (item.output.length / 1024).toFixed(0) + " KB WebP");
  }
  if (dryRun) {
    console.log("DRY RUN: validación terminada. No se subió nada ni se modificó la base de datos.");
    return;
  }

  const uploadedPaths = [];
  const insertedIds = [];
  const previousUrls = new Map((byId || []).filter((row) => pending.some((game) => game.id === row.id)).map((row) => [row.id, row.cover_image]));
  try {
    for (const item of prepared) {
      const suffix = refreshExisting ? "-r" + Date.now() : "";
      const path = platformFolder + "/" + item.game.id + suffix + ".webp";
      const { error } = await supabase.storage.from(bucket).upload(path, item.output, {
        contentType: "image/webp", cacheControl: "31536000", upsert: false
      });
      if (error) throw error;
      uploadedPaths.push(path);
      item.publicUrl = supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
      console.log("Storage OK: " + path);
    }

    for (const item of prepared) {
      const { game, publicUrl } = item;
      if (existingById.has(game.id)) {
        const { error } = await supabase.from("games").update({ cover_image: publicUrl }).eq("id", game.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("games").insert({
          id: game.id, title: game.title, studio: game.studio, platform: platform.name,
          genre: game.genre, description: game.description || null, cover_image: publicUrl, is_recommended: false
        });
        if (error) throw error;
        insertedIds.push(game.id);
        const { error: linkError } = await supabase.from("game_platforms").insert({ game_id: game.id, platform_id: platform.id });
        if (linkError) throw linkError;
      }
    }

    const { data: verified, error: verifyError } = await supabase.from("games")
      .select("id,title,cover_image").in("id", pending.map((game) => game.id));
    if (verifyError) throw verifyError;
    if (verified?.length !== pending.length || verified.some((row) => !row.cover_image)) {
      throw new Error("La verificación final no encontró todos los juegos con carátula.");
    }
    console.log("Carga verificada: " + pending.length + " juegos procesados en " + platform.name + ".");
    for (const row of verified) console.log("OK: " + row.title);
  } catch (error) {
    console.error("Falló la operación. Revirtiendo solo los cambios de esta ejecución.");
    for (const [id, cover_image] of previousUrls) {
      const { error: restoreError } = await supabase.from("games").update({ cover_image }).eq("id", id);
      if (restoreError) console.error("No se pudo restaurar " + id + ": " + restoreError.message);
    }
    if (insertedIds.length) {
      await supabase.from("game_platforms").delete().in("game_id", insertedIds);
      await supabase.from("games").delete().in("id", insertedIds);
    }
    if (uploadedPaths.length) {
      const { error: cleanupError } = await supabase.storage.from(bucket).remove(uploadedPaths);
      if (cleanupError) console.error("Error limpiando Storage: " + cleanupError.message);
    }
    throw error;
  }
}
main().catch((error) => {
  console.error("ERROR:", error.message);
  process.exitCode = 1;
});
