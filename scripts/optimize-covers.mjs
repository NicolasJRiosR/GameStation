import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

// Lee las credenciales localmente; nunca las imprimas ni las subas a GitHub.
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
const maxBytes = 10 * 1024 * 1024;

function storageObjectPath(publicUrl) {
  try {
    const url = new URL(publicUrl);
    const marker = `/storage/v1/object/public/${bucket}/`;
    const index = url.pathname.indexOf(marker);
    return index === -1 ? null : decodeURIComponent(url.pathname.slice(index + marker.length));
  } catch {
    return null;
  }
}

const { data: games, error: gamesError } = await supabase
  .from("games")
  .select("id, title, cover_image")
  .not("cover_image", "is", null)
  .neq("cover_image", "");

if (gamesError) throw gamesError;
if (!games?.length) {
  console.log("No hay carátulas para optimizar.");
  process.exit(0);
}

let optimized = 0;
let failed = 0;
let originalBytes = 0;
let optimizedBytes = 0;

for (const game of games) {
  try {
    console.log(`Procesando: ${game.title}`);
    const response = await fetch(game.cover_image);
    if (!response.ok) throw new Error(`Descarga HTTP ${response.status}`);

    const input = Buffer.from(await response.arrayBuffer());
    if (!input.length || input.length > maxBytes) {
      throw new Error(`Tamaño original no válido: ${input.length} bytes`);
    }

    const output = await sharp(input, { failOn: "none" })
      .rotate()
      .resize({
        width: 600,
        height: 900,
        fit: "inside",
        withoutEnlargement: true
      })
      .webp({ quality: 82, effort: 5, smartSubsample: true })
      .toBuffer();

    const imageInfo = await sharp(output).metadata();
    if (!imageInfo.width || !imageInfo.height || output.length >= input.length) {
      // Si WebP no reduce el archivo, conserva el original para no empeorar la carga.
      console.log(`SIN CAMBIOS: ${game.id} (WebP no reduce el tamaño)`);
      continue;
    }

    const newPath = `optimized/${game.id}.webp`;
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(newPath, output, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: true
      });
    if (uploadError) throw uploadError;

    const { data: publicData } = supabase.storage.from(bucket).getPublicUrl(newPath);
    const { error: updateError } = await supabase
      .from("games")
      .update({ cover_image: publicData.publicUrl })
      .eq("id", game.id);
    if (updateError) throw updateError;

    optimized++;
    originalBytes += input.length;
    optimizedBytes += output.length;
    const reduction = Math.round((1 - output.length / input.length) * 100);
    console.log(`OK: ${game.id} — ${(input.length / 1024).toFixed(0)} KB → ${(output.length / 1024).toFixed(0)} KB (-${reduction}%)`);
  } catch (error) {
    failed++;
    console.error(`ERROR en ${game.id}: ${error.message}`);
  }
}

console.log("\\nResumen de optimización:");
console.log(`Carátulas optimizadas: ${optimized}`);
console.log(`Errores: ${failed}`);
if (originalBytes > 0) {
  const saved = originalBytes - optimizedBytes;
  console.log(`Peso procesado: ${(originalBytes / 1024 / 1024).toFixed(2)} MB → ${(optimizedBytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Reducción media: ${Math.round((1 - optimizedBytes / originalBytes) * 100)}%`);
  console.log(`Espacio ahorrado en descargas: ${(saved / 1024 / 1024).toFixed(2)} MB`);
}
if (failed) process.exit(1);
console.log("Las imágenes originales se conservaron en Storage.");
