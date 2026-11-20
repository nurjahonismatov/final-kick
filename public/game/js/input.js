// Swipe / mouse input. Shooting: swipe speed = power, end point = direction, bend = curve.
// Keeping: swipe (or tap / arrow keys) to dive toward a goal point.
import { pickGoalPoint, setReticle } from "./scene.js";
import { GW, GH } from "./match.js";

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let mode=null, cb=null, pts=[], down=false, curveBias=0, sens=1, hooks={};

function aimFrom(x,y){
  const p=pickGoalPoint(x,y);
  if(!p) return { x:0, y:GH+1.2 };
  return { x:clamp(p.x,-(GW+0.8),GW+0.8), y:clamp(p.y,0.05,GH+1.2) };
}
function blocked(e){ return e.target.closest && e.target.closest("button,input,select,.screen,.result"); }

function onDown(e){
  if(!mode || blocked(e)) return;
  down=true; pts=[{x:e.clientX,y:e.clientY,t:performance.now()}];
}
function onMove(e){
  if(!mode) return;
  if(!down){ if(mode==="shoot" && e.pointerType==="mouse"){ const a=aimFrom(e.clientX,e.clientY); setReticle(a.x,a.y,true); } return; }
  pts.push({x:e.clientX,y:e.clientY,t:performance.now()});
  const a=aimFrom(e.clientX,e.clientY); setReticle(a.x,a.y,true);
  if(mode==="shoot"){ const f=pts[0]; hooks.onPower?.(clamp(Math.hypot(e.clientX-f.x,e.clientY-f.y)/(innerHeight*0.45),0,1)); }
}
function onUp(e){
  if(!down || !mode) return; down=false;
  pts.push({x:e.clientX,y:e.clientY,t:performance.now()});
  const f=pts[0], l=pts[pts.length-1], dx=l.x-f.x, dy=l.y-f.y, dist=Math.hypot(dx,dy);
  if(mode==="keep"){
    const dive = dist<25 ? { x:0, y:1.3 } : (()=>{ const a=aimFrom(l.x,l.y); return { x:clamp(a.x,-3.1,3.1), y:clamp(a.y,0.2,GH) }; })();
    fire(dive); return;
  }
  if(dist<40 || dy>-20){ hooks.onPower?.(0); return; } // must swipe upward
  // speed over the last ~120ms of the gesture
  let i=pts.length-1; while(i>0 && l.t-pts[i].t<120) i--;
  const s=pts[i], dt=Math.max(16,l.t-s.t), speed=Math.hypot(l.x-s.x,l.y-s.y)/dt; // px/ms
  const scale=Math.max(0.6,innerHeight/900);
  const power=clamp(speed/(2.4*scale)*sens,0.15,1);
  let dev=0; for(const p of pts){ const d=(dx*(p.y-f.y)-dy*(p.x-f.x))/dist; if(Math.abs(d)>Math.abs(dev)) dev=d; }
  const curve=clamp(dev/dist*4 + curveBias,-1,1);
  hooks.onPower?.(power);
  fire({ aim:aimFrom(l.x,l.y), power, curve });
}
function onKey(e){
  if(mode==="shoot"){
    if(e.key==="q"||e.key==="Q") curveBias=clamp(curveBias-0.5,-1,1);
    else if(e.key==="e"||e.key==="E") curveBias=clamp(curveBias+0.5,-1,1);
    else return; hooks.onCurve?.(curveBias);
  } else if(mode==="keep"){
    const m={ArrowLeft:{x:-2.6,y:1},ArrowRight:{x:2.6,y:1},ArrowUp:{x:0,y:2.1},ArrowDown:{x:0,y:0.6},a:{x:-2.6,y:1},d:{x:2.6,y:1},w:{x:0,y:2.1}};
    if(m[e.key]) fire(m[e.key]);
  }
}
function fire(v){ const c=cb; mode=null; cb=null; setReticle(0,0,false); c&&c(v); }

export function init(h={}){
  hooks=h;
  addEventListener("pointerdown",onDown); addEventListener("pointermove",onMove);
  addEventListener("pointerup",onUp); addEventListener("pointercancel",()=>{ down=false; });
  addEventListener("keydown",onKey);
}
export function setSensitivity(v){ sens=v||1; }
export function setMode(m, callback){ mode=m; cb=callback||null; down=false; pts=[]; if(m==="shoot"){ curveBias=0; hooks.onCurve?.(0); hooks.onPower?.(0); } if(!m) setReticle(0,0,false); }
export function getMode(){ return mode; }
