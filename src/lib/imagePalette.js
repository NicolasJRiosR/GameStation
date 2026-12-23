import { safeImage } from "./media.js";
export const DEFAULT_POSTER_PALETTE = { accent: "#777777", secondary: "#454545", base: "#242424", ink: "#ffffff" };
const cache = new Map();
function rgbToHsl(r,g,b) {
  r/=255; g/=255; b/=255;
  const max=Math.max(r,g,b), min=Math.min(r,g,b), delta=max-min;
  let h=0, saturation=0;
  const lightness=(max+min)/2;
  if(delta!==0){ saturation=delta/(1-Math.abs(2*lightness-1)); if(max===r)h=60*(((g-b)/delta)%6); else if(max===g)h=60*((b-r)/delta+2); else h=60*((r-g)/delta+4); }
  return [(h+360)%360,saturation,lightness];
}
function hex(c){return "#"+[c.r,c.g,c.b].map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,"0")).join("");}
function mix(a,b,t){return {r:a.r*(1-t)+b.r*t,g:a.g*(1-t)+b.g*t,b:a.b*(1-t)+b.b*t};}
function readPalette(src){
 return new Promise((resolve,reject)=>{
  const image=new Image(); image.crossOrigin="anonymous"; image.decoding="async";
  image.onload=()=>{
   try{
    const size=56, canvas=document.createElement("canvas"); canvas.width=size; canvas.height=size;
    const ctx=canvas.getContext("2d",{willReadFrequently:true}); if(!ctx)throw Error("Canvas no disponible");
    ctx.drawImage(image,0,0,size,size); const px=ctx.getImageData(0,0,size,size).data;
    const buckets=new Map(); let rr=0,rg=0,rb=0,count=0;
    for(let y=0;y<size;y+=2)for(let x=0;x<size;x+=2){
     const i=(y*size+x)*4; if(px[i+3]<180)continue;
     const r=px[i],g=px[i+1],b=px[i+2];
     if(x>=size*.52){rr+=r;rg+=g;rb+=b;count++;}
     const [h,s,l]=rgbToHsl(r,g,b); if(s<.16||l<.12||l>.9)continue;
     const id=Math.floor(h/18),w=.35+s*1.4, bucket=buckets.get(id)||{r:0,g:0,b:0,weight:0,score:0};
     bucket.r+=r*w;bucket.g+=g*w;bucket.b+=b*w;bucket.weight+=w;bucket.score+=w*(.6+s);buckets.set(id,bucket);
    }
    const ranked=[...buckets.values()].sort((a,b)=>b.score-a.score);
    const avg=count?{r:rr/count,g:rg/count,b:rb/count}:{r:36,g:36,b:36};
    const dominant=ranked[0],second=ranked[1];
    const accent=dominant?{r:dominant.r/dominant.weight,g:dominant.g/dominant.weight,b:dominant.b/dominant.weight}:avg;
    const secondary=second?{r:second.r/second.weight,g:second.g/second.weight,b:second.b/second.weight}:mix(accent,{r:255,g:255,b:255},.24);
    const luminance=(.2126*avg.r+.7152*avg.g+.0722*avg.b)/255;
    resolve({accent:hex(accent),secondary:hex(secondary),base:hex(mix(avg,accent,.16)),ink:luminance>.58?"#111111":"#ffffff"});
   }catch(error){reject(error);}
  };
  image.onerror=()=>reject(Error("No se pudo cargar la imagen para analizar sus colores.")); image.src=src;
 });
}
export async function extractGamePalette(game){
 const sources=[...new Set([safeImage(game?.coverImage),safeImage(game?.backdrop)].filter(Boolean))];
 for(const src of sources){try{let request=cache.get(src);if(!request){request=readPalette(src);cache.set(src,request);}return await request;}catch{cache.delete(src);}}
 throw Error("No se encontró una imagen válida para analizar sus colores.");
}
