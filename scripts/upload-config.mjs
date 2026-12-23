export const GAME_IMAGE_BUCKET = "game-images";
export const MAX_SOURCE_IMAGE_BYTES = 20 * 1024 * 1024;

export const COVER_OUTPUT = Object.freeze({
  width: 600,
  height: 900,
  format: "webp",
  quality: 90,
  effort: 6,
  cacheControl: "31536000",
});
