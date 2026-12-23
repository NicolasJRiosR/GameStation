import test from "node:test";
import assert from "node:assert/strict";
import {filterGames,normalizeGameRecord,paginateItems} from "../src/features/games/gameData.js";
const games=[
 {id:"b",title:"Zelda",genre:"Aventura",platforms:[{name:"Nintendo Switch"}],platform:"Nintendo Switch"},
 {id:"a",title:"Mario",genre:"Aventura",platforms:[{name:"Nintendo 64"}],platform:"Nintendo 64"},
 {id:"c",title:"Halo",genre:"Disparos",platforms:[{name:"Xbox One"}],platform:"Xbox One"}
];
test("normaliza relaciones y valores multimedia ausentes",()=>{
 const game=normalizeGameRecord({id:"x",title:"Test",game_platforms:[{platforms:{id:1,name:"Switch",slug:"switch"}}],gallery:null,cover_image:null});
 assert.equal(game.platform,"Switch");assert.equal(game.displayTitle,"Test");assert.deepEqual(game.gallery,[]);assert.equal(game.coverImage,"");
});
test("A-Z mantiene el orden alfabético global",()=>assert.deepEqual(filterGames(games,{sort:"az"}).map(g=>g.title),["Halo","Mario","Zelda"]));
test("combina correctamente plataforma y género",()=>assert.deepEqual(filterGames(games,{activePlatform:"Nintendo 64",activeGenre:"Aventura"}).map(g=>g.id),["a"]));
test("búsqueda ignora mayúsculas y busca en plataformas",()=>assert.equal(filterGames(games,{query:"NINTENDO"}).length,2));
test("paginación corrige páginas fuera de rango",()=>{const result=paginateItems(Array.from({length:41},(_,i)=>i),99,18);assert.equal(result.currentPage,3);assert.deepEqual(result.items,[36,37,38,39,40]);});
