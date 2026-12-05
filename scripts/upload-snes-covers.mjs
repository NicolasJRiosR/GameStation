import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

// Lee .env.local sin agregar dependencias. Nunca subas este archivo a GitHub.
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
const covers = [
  {
    id: "donkey-kong-country",
    file: "donkey-kong-country",
    url: "https://images.launchbox-app.com/de45a6fe-0418-4b04-8c5f-5595f6a9bfa7.png"
  },
  {
    id: "wild-guns",
    file: "wild-guns",
    url: "https://images.launchbox-app.com/d86cbd63-da55-471f-b240-f4b2b8c32ea6.jpg"
  },
  {
    id: "kick-off-3-european-challenge",
    file: "kick-off-3-european-challenge",
    url: "https://images.launchbox-app.com/cd9c6872-e67a-453e-ad01-663b69295b76.png"
  },
  {
    id: "international-superstar-soccer",
    file: "international-superstar-soccer",
    url: "https://images.launchbox-app.com/c1de8653-0e6d-49ae-a218-0e8fb836be5f.png"
  },
  {
    id: "super-multigames-1200-in-1",
    file: "super-multigames-1200-in-1",
    url: "https://down-ph.img.susercontent.com/file/sg-11134202-7repp-m1o5urcdgsda52"
  },
  {
    id: "super-game-121-in-1",
    file: "super-game-121-in-1",
    url: "https://down-br.img.susercontent.com/file/br-11134201-23020-8ozb1cpfs4mv63"
  }
];

function extensionFor(contentType) {
  const mime = contentType.split(";")[0].trim().toLowerCase();
  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif"
  };
  return extensions[mime] ? { mime, ext: extensions[mime] } : null;
}

let failures = 0;
for (const cover of covers) {
  try {
    console.log(`Descargando: ${cover.id}`);
    const response = await fetch(cover.url, {
      headers: { "User-Agent": "GameStation-cover-uploader/1.0" }
    });
    if (!response.ok) throw new Error(`Descarga HTTP ${response.status}`);

    const imageInfo = extensionFor(response.headers.get("content-type") || "");
    if (!imageInfo) throw new Error("La URL no devolvió una imagen JPEG, PNG, WebP o AVIF.");

    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!bytes.length || bytes.length > 10 * 1024 * 1024) {
      throw new Error(`Tamaño de imagen no válido: ${bytes.length} bytes`);
    }

    const storagePath = `super-nintendo/${cover.file}.${imageInfo.ext}`;
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, bytes, {
        contentType: imageInfo.mime,
        cacheControl: "31536000",
        upsert: true
      });
    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
    const { error: updateError } = await supabase
      .from("games")
      .update({ cover_image: data.publicUrl })
      .eq("id", cover.id)
      .select("id")
      .single();
    if (updateError) throw updateError;

    console.log(`OK: ${cover.id}`);
  } catch (error) {
    failures++;
    console.error(`ERROR en ${cover.id}: ${error.message}`);
  }
}

if (failures) {
  console.error(`\nTerminado con ${failures} error(es). Revisa los mensajes anteriores.`);
  process.exit(1);
}
console.log("\nLas seis carátulas se cargaron en Storage y sus URLs quedaron guardadas en games.cover_image.");
