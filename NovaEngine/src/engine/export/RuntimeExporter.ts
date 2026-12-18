import { Scene } from "../core/Scene";
import { AssetManager } from "../assets/AssetManager";
import { SceneExporter } from "./SceneExporter";

export interface StandaloneExportOptions {
  title?: string;
  gravityY?: number;
  playerId?: string | null;
  moveSpeed?: number;
  jumpSpeed?: number;
  background?: string;
}

const safeJson = (value: unknown): string => JSON.stringify(value)!
  .replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026")
  .replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

/** Builds a self-contained Canvas game with bundled assets and Playables lifecycle hooks. */
export class RuntimeExporter {
  static async createHtml(scene: Scene, assets: AssetManager, options: StandaloneExportOptions = {}): Promise<string> {
    const project = await SceneExporter.serializeProject(scene, assets, 20 * 1024 * 1024);
    const title = (options.title || scene.name || "Nova Game").slice(0, 80)
      .replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" } as Record<string, string>)[c]!);
    const payload = safeJson({
      scene: project.scene,
      assets: project.assets,
      config: {
        gravityY: Number.isFinite(options.gravityY) ? options.gravityY : 900,
        playerId: options.playerId ?? scene.objects.find(o => !o.staticBody)?.id ?? null,
        moveSpeed: Number.isFinite(options.moveSpeed) ? Math.max(0, Math.min(2000, options.moveSpeed!)) : 260,
        jumpSpeed: Number.isFinite(options.jumpSpeed) ? Math.max(0, Math.min(3000, options.jumpSpeed!)) : 520,
        background: options.background || "#171c28",
      },
    });

    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="theme-color" content="#171c28"><title>${title}</title>
<script src="https://www.youtube.com/game_api/v1"></script>
<style>
*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#171c28;overscroll-behavior:none}
canvas{display:block;width:100%;height:100%;touch-action:none;outline:none}
#loading{position:fixed;inset:0;display:grid;place-items:center;color:white;background:#171c28;font:14px system-ui;z-index:2}
#touch{position:fixed;inset:auto 16px 16px;display:none;justify-content:space-between;pointer-events:none}
#touch button{pointer-events:auto;width:64px;height:64px;border:1px solid #ffffff55;border-radius:50%;background:#18243acc;color:white;font-size:24px;touch-action:none}
@media(pointer:coarse){#touch{display:flex}}
</style></head><body>
<div id="loading">Loading game…</div><canvas id="game" tabindex="0" aria-label="Game"></canvas>
<div id="touch"><button id="left" aria-label="Move left">←</button><button id="right" aria-label="Move right">→</button><button id="jump" aria-label="Jump">↑</button></div>
<script>
"use strict";
(() => {
const DATA=${payload}, canvas=document.getElementById("game"), ctx=canvas.getContext("2d",{alpha:false});
const loading=document.getElementById("loading"), objects=DATA.scene.objects.map(o=>({...o,vx:o.velocityX||0,vy:o.velocityY||0}));
const byId=new Map(objects.map(o=>[o.id,o])), images=new Map(), audios=new Map(), keys=new Set(), children=new Map();
for(const object of objects){const parent=object.parentId&&byId.has(object.parentId)?object.parentId:null;const bucket=children.get(parent)||[];bucket.push(object);children.set(parent,bucket);}
for(const bucket of children.values())bucket.sort((a,b)=>a.layer-b.layer);
const touch={left:false,right:false,jump:false}, sdk=window.ytgame, playable=!!(sdk&&sdk.IN_PLAYABLES_ENV);\nlet audioEnabled=sdk?sdk.system.isAudioEnabled():true;
const player=byId.get(DATA.config.playerId)||null, fixed=1/60;\nconst tracks=objects.flatMap(target=>(target.animationTracks||[]).map((track,trackIndex)=>({target,track,trackIndex,elapsed:0,forward:true})));
let paused=false,sdkPaused=false,initialized=false,ready=false,frame=0,last=0,accumulator=0,autosaveElapsed=0,cloudLoadCompleted=!playable,mouseAxis=0,mouseJump=false;
for(const asset of DATA.assets){const url="data:"+asset.mimeType+";base64,"+asset.dataBase64;
 if(asset.mimeType.startsWith("image/")){const img=new Image();img.src=url;images.set(asset.id,img);}
 else if(asset.mimeType.startsWith("audio/")){const audio=new Audio(url);audio.preload="auto";audios.set(asset.id,audio);}}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function resize(){if(paused)return;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,innerWidth*dpr);canvas.height=Math.max(1,innerHeight*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
function world(o,seen=new Set()){if(seen.has(o.id))throw Error("Hierarchy cycle");seen.add(o.id);const p=o.parentId?byId.get(o.parentId):null;if(!p){seen.delete(o.id);return{x:o.x,y:o.y,sx:o.scaleX,sy:o.scaleY,r:o.rotation};}
 const t=world(p,seen),a=t.r*Math.PI/180,ox=o.x*t.sx,oy=o.y*t.sy;seen.delete(o.id);
 return{x:t.x+ox*Math.cos(a)-oy*Math.sin(a),y:t.y+ox*Math.sin(a)+oy*Math.cos(a),sx:t.sx*o.scaleX,sy:t.sy*o.scaleY,r:t.r+o.rotation};}
function hideSubtree(o,visited){if(visited.has(o.id))return;visited.add(o.id);for(const child of children.get(o.id)||[])hideSubtree(child);}\nfunction draw(o,visited){if(visited.has(o.id))return;visited.add(o.id);if(!o.visible){for(const child of children.get(o.id)||[])hideSubtree(child);return;}ctx.save();ctx.globalAlpha*=clamp(o.opacity??1,0,1);
 ctx.translate(o.x,o.y);ctx.rotate(o.rotation*Math.PI/180);ctx.scale(o.scaleX,o.scaleY);
 const img=o.assetId?images.get(o.assetId):null;if(img&&img.complete&&img.naturalWidth)ctx.drawImage(img,-o.width/2,-o.height/2,o.width,o.height);
 else{ctx.fillStyle=o.color;if(o.shape==="circle"){ctx.beginPath();ctx.arc(0,0,o.radius,0,Math.PI*2);ctx.fill();}else ctx.fillRect(-o.width/2,-o.height/2,o.width,o.height);}
 for(const child of children.get(o.id)||[])draw(child,visited);ctx.restore();}
function render(){const w=canvas.clientWidth,h=canvas.clientHeight;ctx.fillStyle=DATA.config.background;ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);
 const visited=new Set();for(const root of children.get(null)||[])draw(root,visited);
 for(const o of objects)if(!visited.has(o.id))draw(o,visited);ctx.restore();}
function setWorldPosition(o,x,y){const p=o.parentId?byId.get(o.parentId):null;if(!p){o.x=x;o.y=y;return;}const t=world(p),dx=x-t.x,dy=y-t.y,a=-t.r*Math.PI/180;
 if(Math.abs(t.sx)<1e-8||Math.abs(t.sy)<1e-8)return;o.x=(dx*Math.cos(a)-dy*Math.sin(a))/t.sx;o.y=(dx*Math.sin(a)+dy*Math.cos(a))/t.sy;}
function bounds(o){const t=world(o),a=t.r*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
 if(o.shape==="circle"){const r=o.radius*Math.max(Math.abs(t.sx),Math.abs(t.sy));return{x:t.x,y:t.y,hw:r,hh:r,circle:true,r};}
 const hw=o.width*Math.abs(t.sx)/2,hh=o.height*Math.abs(t.sy)/2;return{x:t.x,y:t.y,hw:c*hw+s*hh,hh:s*hw+c*hh,circle:false};}
function effectivelyVisible(o){const seen=new Set();let current=o;while(current){if(!current.visible||seen.has(current.id))return false;seen.add(current.id);if(!current.parentId)return true;current=byId.get(current.parentId);if(!current)return false;}return true;}
function candidatePairs(){const cell=128,grid=new Map(),oversized=[],pairs=new Map(),active=objects.filter(effectivelyVisible),order=new Map(active.map((o,i)=>[o.id,i]));
 const add=(a,b)=>{if(a===b)return;const pair=order.get(a.id)<order.get(b.id)?[a,b]:[b,a];pairs.set(pair[0].id+":"+pair[1].id,pair);};
 for(const o of active){const b=bounds(o),minX=Math.floor((b.x-b.hw)/cell),maxX=Math.floor((b.x+b.hw)/cell),minY=Math.floor((b.y-b.hh)/cell),maxY=Math.floor((b.y+b.hh)/cell),count=(maxX-minX+1)*(maxY-minY+1);
 if(!Number.isFinite(count)||count>256){oversized.push(o);continue;}
 for(let x=minX;x<=maxX;x++)for(let y=minY;y<=maxY;y++){const key=x+":"+y,bucket=grid.get(key)||[];for(const other of bucket)add(other,o);bucket.push(o);grid.set(key,bucket);}}
 for(const o of oversized)for(const other of active)add(o,other);
 return [...pairs.values()].sort((a,b)=>order.get(a[0].id)-order.get(b[0].id)||order.get(a[1].id)-order.get(b[1].id));}
function hit(a,b){const dx=b.x-a.x,dy=b.y-a.y;if(a.circle&&b.circle){const d=Math.hypot(dx,dy),p=a.r+b.r-d;return p>0?{nx:d?dx/d:1,ny:d?dy/d:0,p}:null;}
 if(a.circle||b.circle){const q=a.circle?a:b,r=a.circle?b:a,px=clamp(q.x,r.x-r.hw,r.x+r.hw),py=clamp(q.y,r.y-r.hh,r.y+r.hh),vx=q.x-px,vy=q.y-py,d=Math.hypot(vx,vy);
 if(d>=q.r)return null;const nx=d?vx/d:1,ny=d?vy/d:0;return a.circle?{nx:-nx,ny:-ny,p:q.r-d}:{nx,ny,p:q.r-d};}
 const px=a.hw+b.hw-Math.abs(dx),py=a.hh+b.hh-Math.abs(dy);if(px<=0||py<=0)return null;return px<py?{nx:dx>=0?1:-1,ny:0,p:px}:{nx:0,ny:dy>=0?1:-1,p:py};}
function animate(dt){for(const state of tracks){if(state.done)continue;const t=state.track;state.elapsed+=dt;const delay=t.delay||0;if(state.elapsed<delay)continue;
 const p=Math.min(1,(state.elapsed-delay)/t.duration),v=t.easing==="easeInOut"?(p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2):p;
 const from=state.forward?t.from:t.to,to=state.forward?t.to:t.from,value=from+(to-from)*v;
 if(t.property==="x")state.target.x=value;else if(t.property==="y")state.target.y=value;else if(t.property==="rotation")state.target.rotation=value;
 else if(t.property==="scaleX")state.target.scaleX=value;else if(t.property==="scaleY")state.target.scaleY=value;else if(t.property==="opacity")state.target.opacity=clamp(value,0,1);
 if(p>=1){if(!t.loop)state.done=true;else{if(t.pingPong)state.forward=!state.forward;else state.forward=true;state.elapsed=delay;}}}
}
function simulate(dt){if(player&&!player.staticBody){const h=clamp((keys.has("ArrowRight")||keys.has("KeyD")||touch.right?1:0)-(keys.has("ArrowLeft")||keys.has("KeyA")||touch.left?1:0)+mouseAxis,-1,1);player.vx=h*DATA.config.moveSpeed;
 if((keys.has("Space")||keys.has("ArrowUp")||keys.has("KeyW")||touch.jump||mouseJump)&&Math.abs(player.vy)<30)player.vy=-DATA.config.jumpSpeed;mouseJump=false;}
 for(const o of objects){if(o.staticBody||!effectivelyVisible(o))continue;const t=world(o);setWorldPosition(o,t.x+o.vx*dt+(o.accelerationX||0)*dt*dt/2,t.y+o.vy*dt+(DATA.config.gravityY+(o.accelerationY||0))*dt*dt/2);o.vx+=(o.accelerationX||0)*dt;o.vy+=(DATA.config.gravityY+(o.accelerationY||0))*dt;}
 for(const [a,b] of candidatePairs()){if(a.staticBody&&b.staticBody)continue;
 let ancestor=false,p=b.parentId,n=0;while(p&&n++<objects.length){if(p===a.id){ancestor=true;break;}p=byId.get(p)?.parentId||null;}p=a.parentId;n=0;
 while(!ancestor&&p&&n++<objects.length){if(p===b.id){ancestor=true;break;}p=byId.get(p)?.parentId||null;}if(ancestor)continue;
 const m=hit(bounds(a),bounds(b));if(!m)continue;const ia=a.staticBody?0:1/Math.max(.01,a.mass),ib=b.staticBody?0:1/Math.max(.01,b.mass),sum=ia+ib;if(!sum)continue;
 const correction=Math.max(m.p-.01,0)*.8/sum;if(ia){const t=world(a);setWorldPosition(a,t.x-m.nx*correction*ia,t.y-m.ny*correction*ia);}if(ib){const t=world(b);setWorldPosition(b,t.x+m.nx*correction*ib,t.y+m.ny*correction*ib);}
 const relative=(b.vx-a.vx)*m.nx+(b.vy-a.vy)*m.ny;if(relative<0){const impulse=-(1+Math.min(a.restitution,b.restitution))*relative/sum;if(ia){a.vx-=impulse*ia*m.nx;a.vy-=impulse*ia*m.ny;}if(ib){b.vx+=impulse*ib*m.nx;b.vy+=impulse*ib*m.ny;}}}}
function save(finalFlush=false){const data=JSON.stringify({version:1,objects:objects.map(o=>({id:o.id,x:o.x,y:o.y,vx:o.vx,vy:o.vy})),animations:tracks.map(s=>({objectId:s.target.id,trackIndex:s.trackIndex,elapsed:s.elapsed,forward:s.forward,done:!!s.done}))});const limit=finalFlush?64*1024:3*1024*1024;if(data.length*2>limit)return Promise.reject(Error(finalFlush?"Final pause flush exceeds 64 KiB.":"Save data exceeds 3 MiB."));
 if(playable){if(!cloudLoadCompleted)return Promise.reject(Error("Cloud save is unavailable because loadData() did not complete."));return sdk.game.saveData(data);}try{localStorage.setItem("nova-runtime-save",data);return Promise.resolve();}catch(e){return Promise.reject(e);}}
function restore(data){if(!data)return;try{const state=JSON.parse(data);if(state.version!==1||!Array.isArray(state.objects))return;for(const s of state.objects){const o=byId.get(s.id);if(!o)continue;for(const k of ["x","y","vx","vy"])if(Number.isFinite(s[k]))o[k]=s[k];}if(Array.isArray(state.animations))for(const saved of state.animations){const active=tracks.find(item=>item.target.id===saved.objectId&&item.trackIndex===saved.trackIndex);if(active){if(Number.isFinite(saved.elapsed))active.elapsed=Math.max(0,saved.elapsed);if(typeof saved.forward==="boolean")active.forward=saved.forward;if(typeof saved.done==="boolean")active.done=saved.done;}}}catch(e){console.warn("Ignoring invalid saved state",e);}}
function stopAudio(){for(const a of audios.values()){a.pause();a.currentTime=0;}}
function pause(){if(paused)return;paused=true;cancelAnimationFrame(frame);frame=0;keys.clear();touch.left=touch.right=touch.jump=false;mouseAxis=0;mouseJump=false;stopAudio();void save(true).catch(e=>console.warn("Final pause save skipped or failed",e));}
function start(){if(sdkPaused||(!paused&&frame))return;paused=false;resize();last=performance.now();accumulator=0;frame=requestAnimationFrame(loop);}
function loop(now){if(paused)return;const dt=Math.min((now-last)/1000,.1);last=now;accumulator+=dt;autosaveElapsed+=dt;while(accumulator>=fixed){simulate(fixed);animate(fixed);accumulator-=fixed;}if(autosaveElapsed>=30){autosaveElapsed=0;if(!playable||cloudLoadCompleted)void save().catch(e=>console.warn("Periodic save failed",e));}render();
 if(!ready){ready=true;loading.remove();if(sdk){sdk.game.firstFrameReady();sdk.game.gameReady();}}frame=requestAnimationFrame(loop);}
function setAudio(enabled){audioEnabled=enabled;if(!enabled)stopAudio();}
window.addEventListener("keydown",e=>{if(!paused)keys.add(e.code);});window.addEventListener("keyup",e=>keys.delete(e.code));window.addEventListener("blur",()=>keys.clear());
for(const [id,key] of [["left","left"],["right","right"],["jump","jump"]]){const button=document.getElementById(id);button.addEventListener("pointerdown",e=>{e.preventDefault();if(paused)return;touch[key]=true;button.setPointerCapture(e.pointerId);});
 button.addEventListener("pointerup",()=>touch[key]=false);button.addEventListener("pointercancel",()=>touch[key]=false);button.addEventListener("lostpointercapture",()=>touch[key]=false);}
canvas.addEventListener("pointermove",event=>{if(paused)return;if(event.pointerType==="mouse"){const rect=canvas.getBoundingClientRect();mouseAxis=clamp((event.clientX-rect.left-rect.width/2)/(rect.width/2),-1,1);}});\ncanvas.addEventListener("pointerdown",async event=>{if(paused)return;canvas.focus();if(event.pointerType==="mouse")mouseJump=true;if(audioEnabled){const audio=audios.values().next().value;if(audio){try{audio.currentTime=0;await audio.play();}catch(e){console.warn("Audio playback unavailable",e);}}}});\ncanvas.addEventListener("pointerleave",()=>mouseAxis=0);window.addEventListener("resize",resize);resize();
async function initialize(){let data=null;if(playable){try{data=await sdk.game.loadData();cloudLoadCompleted=true;}catch(e){cloudLoadCompleted=false;console.warn("Cloud load failed; starting new game. Cloud saving is disabled for this session.",e);}}
 else{try{data=localStorage.getItem("nova-runtime-save");}catch(e){console.warn("Local save unavailable",e);}}restore(data);
 await Promise.all([...images.values()].map(image=>image.decode().catch(error=>console.warn("Image asset could not be decoded",error))));
 if(sdk){sdk.system.onAudioEnabledChange(setAudio);setAudio(sdk.system.isAudioEnabled());}
 initialized=true;paused=true;start();}
if(sdk){sdk.system.onPause(()=>{sdkPaused=true;pause();});sdk.system.onResume(()=>{sdkPaused=false;setAudio(sdk.system.isAudioEnabled());if(paused&&initialized)start();});}\ninitialize().catch(e=>{console.error(e);loading.textContent="Unable to start game. Please reload.";});
})();
</script></body></html>`;
  }

  static async download(scene: Scene, assets: AssetManager, options: StandaloneExportOptions = {}, filename = "nova-playable.html"): Promise<void> {
    const html = await this.createHtml(scene, assets, options);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    if (blob.size >= 30 * 1024 * 1024) throw new Error("Standalone game exceeds YouTube's 30 MiB file limit. Reduce embedded assets.");
    const url = URL.createObjectURL(blob), anchor = document.createElement("a");
    anchor.href = url; anchor.download = filename; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
