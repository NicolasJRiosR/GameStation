import React, {memo} from "react";
import {safeImage} from "../../lib/media.js";
export const GamePosterThumbnail=memo(function GamePosterThumbnail({game,selected,onSelect}){
 const source=safeImage(game.coverImage||game.backdrop);
 return <button className={"game-poster-thumb"+(selected?" selected":"")} type="button" onClick={()=>onSelect(game)} onMouseEnter={()=>onSelect(game)} onFocus={()=>onSelect(game)} aria-label={"Mostrar "+game.title} aria-pressed={selected}>
  {source?<img src={source} alt="" loading="lazy" decoding="async" fetchPriority="low"/>:<span aria-hidden="true"/>}
 </button>;
});
