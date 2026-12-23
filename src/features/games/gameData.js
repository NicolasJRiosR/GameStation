export function normalizeGameRecord(game) {
 const platforms=(game.game_platforms||[]).map(relation=>relation.platforms).filter(Boolean);
 return {...game,platforms,platform:platforms.map(platform=>platform.name).join(", "),displayTitle:game.display_title||game.title,coverImage:game.cover_image||"",backdrop:game.backdrop||game.cover_image||"",gallery:Array.isArray(game.gallery)?game.gallery:[]};
}
export function getPlatformPriority(game) {
 const names=(game.platforms||[]).map(platform=>platform.name);
 if(names.some(name=>name==="Nintendo Switch"||name==="Nintendo Switch 2"))return 0;
 if(names.some(name=>name.toLowerCase().includes("wii u")))return 1;
 if(names.some(name=>["Nintendo 64","Nintendo GameCube","Super Nintendo"].includes(name)))return 3;
 return 2;
}
export function filterGames(games,{activePlatform="Todas",activeGenre="Todas",query="",sort="featured"}={}) {
 const normalized=query.trim().toLocaleLowerCase("es"), noPlatform=!activePlatform||activePlatform==="Todas", noGenre=!activeGenre||activeGenre==="Todas";
 const result=games.filter(game=>{
  const platformMatch=noPlatform||(game.platforms||[]).some(platform=>platform.name===activePlatform);
  const genreMatch=noGenre||game.genre===activeGenre;
  const searchable=[game.title,game.studio,game.genre,game.platform,game.description].filter(Boolean).join(" ").toLocaleLowerCase("es");
  return platformMatch&&genreMatch&&(!normalized||searchable.includes(normalized));
 });
 if(sort==="az")return result.sort((a,b)=>a.title.localeCompare(b.title,"es"));
 return result.sort((a,b)=>getPlatformPriority(a)-getPlatformPriority(b));
}
export function paginateItems(items,page,pageSize=18) {
 const safePage=Math.max(1,Number.isInteger(page)?page:1), safeSize=Math.max(1,Number.isInteger(pageSize)?pageSize:18);
 const totalPages=Math.max(1,Math.ceil(items.length/safeSize)), currentPage=Math.min(safePage,totalPages), start=(currentPage-1)*safeSize;
 return {items:items.slice(start,start+safeSize),currentPage,totalPages,totalItems:items.length};
}
