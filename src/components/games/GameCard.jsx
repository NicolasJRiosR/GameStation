import React,{memo,useState} from "react";
import {safeImage} from "../../lib/media.js";
const GameCover=memo(function GameCover({game}){
 const [failed,setFailed]=useState(false), source=safeImage(game.coverImage||game.backdrop);
 return <div className="game-cover">{source&&!failed?<img src={source} alt={game.title} loading="lazy" decoding="async" fetchPriority="low" onError={()=>setFailed(true)}/>:<span className="cover-placeholder" aria-hidden="true">GS</span>}{game.tag&&<span className="tag">{game.tag}</span>}</div>;
});
export const GameCard=memo(function GameCard({game,onSelect,selected=false}){
 const names=(game.platforms||[]).map(platform=>platform.name);
 const vertical=names.some(name=>["Nintendo 64","Nintendo GameCube","Super Nintendo"].includes(name));
 const flags=[
  vertical?"game-card-vertical":"game-card-horizontal",
  game.title==="Donkey Kong Country"&&names.includes("Super Nintendo")&&"game-card-dkc-snes",
  names.some(name=>name.toLowerCase().includes("wii u"))&&"game-card-wiiu",
  names.some(name=>name.toLowerCase().includes("playstation 2")||name.toLowerCase()==="ps2")&&"game-card-ps2",
  names.some(name=>name.toLowerCase().includes("playstation 5")||name.toLowerCase()==="ps5")&&"game-card-ps5",
  names.some(name=>name==="Nintendo Switch"||name==="Nintendo Switch 2")&&"game-card-switch",
  names.includes("Xbox 360")&&"game-card-xbox360",
  names.includes("Xbox One")&&"game-card-xboxone",
  selected&&"is-selected"
 ].filter(Boolean).join(" ");
 return <button className={"game-card "+flags} type="button" onClick={()=>onSelect(game)} aria-label={\`Seleccionar \${game.title}\`}>
  <GameCover game={game}/><div className="game-card-body"><h4>{game.title}</h4><p>{game.studio||"GameStation"}</p><div className="game-card-meta"><span>{game.platform||"SIN CONSOLA ASIGNADA"}</span><span className="game-genre">{game.genre||"Videojuego"}</span></div></div>
 </button>;
});
