import {W,H,X,CAPACITY,MOUTH,POINTS,pickupY,birdY,mouthX} from "./flight.mjs";

const gold="#ffda82", frost="#edf6ec", ink="#162744";
const TAU=Math.PI*2;
function disc(c,x,y,r,color) { c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,TAU); c.fill(); }
function box(c,x,y,w,h,r,color) { c.fillStyle=color; c.beginPath(); c.roundRect(x,y,w,h,r); c.fill(); }
function poly(c,points,color) {
  c.fillStyle=color; c.beginPath(); c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath(); c.fill();
}
function star(c,x,y,r,color) {
  poly(c,[x,y-r,x+r*.23,y-r*.22,x+r,y,x+r*.23,y+r*.22,x,y+r,x-r*.23,y+r*.22,x-r,y,x-r*.23,y-r*.22],color);
}
function label(c,t,x,y,size,color,align="left",weight=700) {
  c.font=`${weight} ${size}px system-ui,sans-serif`; c.textAlign=align;
  c.fillStyle=color; c.fillText(t,x,y);
}
function layer(w,h) {
  const a=document.createElement("canvas"); a.width=w*2; a.height=h*2;
  const c=a.getContext("2d"); c.scale(2,2); return [a,c];
}
function fir(c,x,y,k,color) {
  poly(c,[x,y-42*k,x+8*k,y-22*k,x+5*k,y-23*k,x+13*k,y-6*k,x+9*k,y-8*k,x+16*k,y,x-16*k,y,x-9*k,y-8*k,x-13*k,y-6*k,x-5*k,y-23*k,x-8*k,y-22*k],color);
}
export function makeScenery() {
  const [sky,c]=layer(W,H);
  const dusk=c.createLinearGradient(0,0,0,H);
  dusk.addColorStop(0,"#101831"); dusk.addColorStop(.42,"#244060");
  dusk.addColorStop(.72,"#58838b"); dusk.addColorStop(1,"#e9b397");
  c.fillStyle=dusk; c.fillRect(0,0,W,H);
  for(let i=0;i<93;i++) {
    const x=(i*173+31)%W, y=(i*i*13+23*i+9)%226;
    if(i%11===0) star(c,x,y,2.7,"#ffdfaa");
    else disc(c,x,y,i%3===0?1.15:.65,i%4?"#c5dae0":"#f5d399");
  }
  const halo=c.createRadialGradient(530,82,17,530,82,68);
  halo.addColorStop(0,"#ffe7aa32"); halo.addColorStop(1,"#ffe7aa00");
  c.fillStyle=halo;c.fillRect(458,12,144,144);
  disc(c,530,82,23,"#ffe8b1"); disc(c,522,77,4,"#f5dca8"); disc(c,537,91,3,"#f5dca8");
  poly(c,[0,251,68,198,94,208,153,149,193,192,233,163,291,223,352,177,379,190,424,144,470,198,503,170,575,224,640,185,640,H,0,H],"#48667b");
  for(const [x,y] of [[153,149],[233,163],[424,144],[503,170]])
    poly(c,[x-17,y+18,x,y,x+15,y+17,x+5,y+13,x+1,y+16,x-4,y+11],"#acc3c6");
  c.fillStyle="#385a6b";c.beginPath();c.moveTo(0,225);
  c.bezierCurveTo(134,191,178,258,302,223);c.bezierCurveTo(418,184,498,254,640,209);
  c.lineTo(W,H);c.lineTo(0,H);c.fill();

  const [village,v]=layer(W,146);
  for(let i=0;i<36;i++) fir(v,(i*71)%W,70+(i*29)%40,.43+(i%6)/11,"#345565");
  for(let i=0;i<16;i++) {
    const x=i*41,y=66+(i*17)%30;
    v.fillStyle="#456577";v.fillRect(x,y,26,34);
    poly(v,[x-3,y,x+12,y-11,x+29,y,x+26,y+2,x+12,y-6,x,y+3],"#b8cbd0");
    v.fillStyle="#e9c88d"; v.fillRect(x+5,y+9,3,5); v.fillRect(x+17,y+9,3,5);
  }
  // A village bell tower and fir trees scroll past behind the playable roofs.
  v.fillStyle="#54717c";v.fillRect(319,37,19,66);
  poly(v,[313,40,328,9,344,40],"#203d51"); disc(v,328,49,4,"#f0d7a2");
  for(let i=0;i<22;i++) fir(v,(i*103)%W,126+(i%3)*6,.65+(i%4)/9,"#284957");
  return {sky,village};
}

function cottage(c,h) {
  const {x,width:w,roof:y,style}=h, cx=mouthX(h);
  if(x>W+4)return;
  c.fillStyle=["#a55554","#427575","#a27057"][style];c.fillRect(x+3,y+22,w-6,H-y-22);
  c.fillStyle="#253c4a";c.fillRect(x+3,y+22,w-6,5);
  for(let i=19;i<w-7;i+=32) {
    const wy=y+40;box(c,x+i-2,wy-2,15,20,2,"#3d4749");box(c,x+i,wy,11,16,1,"#ffd78c");
    c.fillStyle="#895a42";c.fillRect(x+i+5,wy,1.3,17);c.fillRect(x+i,wy+7,11,1.6);
  }
  // Chimney mouth is both the illustrated lip and the delivery hitbox.
  box(c,cx-15,h.lip+4,30,y+17-h.lip,2,"#9f5d57");
  c.fillStyle="#c17d68";c.fillRect(cx-13,h.lip+13,11,2);c.fillRect(cx+3,h.lip+20,10,2);
  poly(c,[x-4,y+23,x+w*.5,y-2,x+w+4,y+23,x+w+1,y+30,x+w*.5,y+7,x,y+31],"#294759");
  poly(c,[x-4,y+21,x+w*.5,y-4,x+w+4,y+21,x+w+1,y+26,x+w*.5,y+2,x,y+27],"#dfedf0");
  const color=h.delivered?"#9ad6b9":"#e6edef";
  box(c,cx-MOUTH/2-2,h.lip-2,MOUTH+4,10,3,color);
  box(c,cx-MOUTH/2+2,h.lip,MOUTH-4,5,2,"#313c4b");
  if(h.delivered) star(c,cx,h.lip-11,6,gold);
}
function owl(c,s,b) {
  const flap=Math.sin(s.time*9+b.phase);
  c.save();c.translate(b.x,birdY(b));c.scale(Math.sign(b.vx),1);
  // Far wing, barred tail, then the near wing and the owl's pale facial disk.
  poly(c,[-6,1,-17,-10-flap*5,-11,-9-flap*4,-5,-7-flap*3,3,1],"#98b5c2");
  poly(c,[-4,1,-19,1,-15,6,-5,7,5,4],"#b8cbd0");
  c.fillStyle="#d6e0df";c.beginPath();c.ellipse(0,1,12,7,-.12,0,TAU);c.fill();
  c.save();c.translate(-1,0);c.rotate(.14+flap*.72);
  c.beginPath();c.moveTo(6,1);c.quadraticCurveTo(-3,-13,-21,-14);
  c.lineTo(-16,-8);c.lineTo(-19,-8);c.quadraticCurveTo(-9,3,2,5);
  c.closePath();c.fillStyle="#eff1df";c.fill();
  poly(c,[-16,-12,-12,-10,-10,-6,-13,-8],"#8aa5b2");
  poly(c,[-9,-9,-6,-7,-4,-3,-7,-5],"#8aa5b2");c.restore();
  disc(c,8,-3,7,"#adbfc4");disc(c,10,-3,5.6,"#fff1cf");
  disc(c,12,-4,2.4,"#eeb75e");disc(c,12.5,-4,1.3,ink);
  poly(c,[14,-2,18,-1,14,1],"#b77a43");c.restore();
}
function present(c,x,y,sky) {
  const k=sky?1:.76;c.save();c.translate(x,y);c.scale(k,k);
  if(sky) { disc(c,0,0,17,"#ffdc8c25"); star(c,14,-10,3,gold); star(c,-14,6,2,frost); }
  box(c,-8,-6,16,13,2,sky?"#49b6a8":"#dc625b");
  box(c,-9,-8,18,4,1,sky?"#82d8c6":"#fa9885");
  c.fillStyle="#ffe19a";c.fillRect(-1.5,-8,3,15);
  c.strokeStyle=gold;c.lineWidth=1.6;c.beginPath();c.moveTo(0,-8);
  c.bezierCurveTo(-10,-8,-7,-17,0,-9);c.bezierCurveTo(7,-17,10,-8,0,-8);c.stroke();
  c.restore();
}
export function paint(c,s,art,sprite,best) {
  c.drawImage(art.sky,0,0,W,H);
  const offset=(s.distance*.27)%W;
  c.drawImage(art.village,-offset,214,W,146);c.drawImage(art.village,W-offset,214,W,146);
  c.fillStyle="#acc7cb";c.fillRect(0,H-15,W,15);
  for(const h of s.houses)cottage(c,h);
  const ready=s.mode==="ready", sx=ready?139:X, sy=ready?146:s.y;
  for(let i=0;i<9;i++){
    const ph=(i/9+s.time*.45)%1;
    star(c,sx-48-ph*65,sy+11+Math.sin(ph*8+i)*5,2.6*(1-ph)+.5,"#f6d69d");
  }
  if(!ready) {
    for(const p of s.pickups) present(c,p.x,pickupY(s,p),true);
    for(const p of s.drops) present(c,p.x,p.y,false);
    if(s.bird) owl(c,s,s.bird);
  }
  c.save(); c.translate(sx,sy); c.rotate(ready?-.045:s.vy*.00061);
  const w=ready?192:118;c.drawImage(sprite,-w/2,-w*.22,w,w*.44);c.restore();
  for(const p of s.sparks) {
    c.save();c.globalAlpha=Math.min(1,p.life*3);star(c,p.x-17,p.y-4,3,gold);
    label(c,p.kind==="score"?`+${POINTS}`:"+1",p.x,p.y,18,gold,"center",850);c.restore();
  }
  box(c,12,11,107,34,11,"#112139e8");star(c,28,28,7,gold);
  label(c,String(s.score),42,35,20,frost);
  box(c,W-160,11,148,34,11,"#112139e8");
  label(c,"DARILA",W-149,33,12,"#dbe9e6","left",800);
  for(let i=0;i<CAPACITY;i++){
    const x=W-94+i*15;box(c,x,22,12,12,2,i<s.stock?"#ffcd79":"#4d687a");
    if(i<s.stock){c.fillStyle="#bc644c";c.fillRect(x+5,22,2,12);c.fillRect(x,25,12,2);}
  }
  if(ready) {
    label(c,"BOŽIČNA",391,115,23,gold,"center",850);
    label(c,"zračna pošta",391,153,39,frost,"center",850);
  } else if(s.mode==="over" || s.mode==="paused"){
    box(c,175,95,290,95,18,"#102039f0");
    const over=s.mode==="over";
    label(c,over?"Konec vožnje":"Premor",320,132,27,frost,"center",800);
    label(c,over?`Točke: ${s.score}  ·  Rekord: ${best}`:"Nadaljuj, ko želiš.",320,162,16,gold,"center");
  }
}
