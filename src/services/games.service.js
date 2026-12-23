import { supabase } from "../lib/supabase.js";
import { normalizeGameRecord } from "../features/games/gameData.js";
const GAME_SELECT="id, title, display_title, studio, platform, genre, status, tag, description, cover_image, backdrop, gallery, video_url, is_recommended, game_platforms(platforms(id, name, slug))";
export async function fetchCatalogData(){
 const [gamesResult,platformsResult]=await Promise.allSettled([
  supabase.from("games").select(GAME_SELECT).order("title",{ascending:true}),
  supabase.from("platforms").select("id, name, slug").order("name",{ascending:true})
 ]);
 if(gamesResult.status==="rejected")throw gamesResult.reason;
 if(gamesResult.value.error)throw gamesResult.value.error;
 const platformError=platformsResult.status==="rejected"?platformsResult.reason:platformsResult.value.error;
 return {games:(gamesResult.value.data||[]).map(normalizeGameRecord),platforms:platformError?[]:(platformsResult.value.data||[]),platformError:platformError||null};
}
