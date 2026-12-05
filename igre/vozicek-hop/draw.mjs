import { W, H, GROUND, RUNNER_W, RUNNER_X } from "./engine.mjs";

const ink = "#163d46", cream = "#fff6de";

function oval(c, x, y, rx, ry, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  c.fill();
}

function shape(c, color, points) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
  c.closePath();
  c.fill();
}

function sign(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, 5);
  c.fill();
}

function text(c, label, x, y, size, color, align = "left", mono = false) {
  c.textAlign = align;
  c.font = `bold ${size}px ${mono ? "ui-monospace, monospace" : "system-ui, sans-serif"}`;
  c.fillStyle = color;
  c.fillText(label, x, y);
}

// Draw the far landscape once. Only the near park and path scroll.
export function scenery() {
  const image = document.createElement("canvas");
  image.width = W * 2; image.height = H * 2;
  const c = image.getContext("2d");
  c.scale(2, 2);
  const sky = c.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, "#9ed5de");
  sky.addColorStop(1, "#fff0cb");
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  oval(c, 443, 81, 32, 32, "#ffe4a0");
  for (const [x, y, k] of [[88, 85, 0.8], [313, 66, 0.58], [525, 103, 1]]) {
    c.save(); c.translate(x, y); c.scale(k, k);
    c.fillStyle = "#f4f4df"; c.beginPath(); c.moveTo(-44, 4);
    c.quadraticCurveTo(-38, -7, -25, -5); c.bezierCurveTo(-14,-25,7,-24,14,-9);
    c.quadraticCurveTo(32,-13,36,-1); c.lineTo(52,4); c.fill(); c.restore();
  }
  shape(c, "#aecac6", [[0,160],[62,123],[93,134],[128,108],[174,139],[227,88],[252,110],[270,98],[325,144],[381,116],[405,129],[491,98],[551,137],[600,121],[600,232],[0,232]]);
  shape(c, "#e1eade", [[199,115],[227,88],[247,106],[231,100],[224,105],[221,101]]);
  shape(c, "#cadfd3", [[467,111],[491,98],[513,112],[496,107],[487,109],[486,106]]);
  c.fillStyle = "#83b4a1"; c.beginPath(); c.moveTo(0,158);
  c.bezierCurveTo(83,188,153,119,252,159); c.bezierCurveTo(347,195,432,122,600,162);
  c.lineTo(W,GROUND); c.lineTo(0,GROUND); c.fill();
  c.fillStyle = "#659987"; c.beginPath(); c.moveTo(0,188);
  c.bezierCurveTo(107,151,192,209,306,178); c.bezierCurveTo(412,148,487,178,600,158);
  c.lineTo(W,GROUND); c.lineTo(0,GROUND); c.fill();
  c.fillStyle = "#b4c990"; c.fillRect(0,213,W,45);
  return image;
}

function park(c, distance) {
  const shift = (distance * 0.27) % 310;
  for (let x = -shift - 80; x < W + 85; x += 310) {
    for (const [offset, scale] of [[0,0.93],[44,0.60],[221,0.8]]) {
      c.save(); c.translate(x + offset, 224); c.scale(scale,scale);
      c.fillStyle = "#597e67"; c.fillRect(-2,-30,4,30);
      c.fillStyle = "#60977c"; c.beginPath(); c.moveTo(0,-89);
      c.bezierCurveTo(16,-65,22,-24,1,-22); c.bezierCurveTo(-20,-20,-16,-61,0,-89); c.fill();
      c.fillStyle = "#78aa80"; c.beginPath(); c.moveTo(0,-85);
      c.quadraticCurveTo(-19,-42,-3,-25); c.closePath(); c.fill(); c.restore();
    }
    // A slatted park bench behind the kerb, well off the running lane.
    c.fillStyle = "#628578"; c.fillRect(x+102,203,3,14); c.fillRect(x+140,203,3,14);
    c.fillStyle = "#997653"; c.fillRect(x+99,196,48,3); c.fillRect(x+99,201,48,3); c.fillRect(x+97,208,52,3);
  }
  c.fillStyle = "#d1d49e"; c.fillRect(0,231,W,12);
  c.fillStyle = "#f2dbac"; c.fillRect(0,243,W,H-243);
  c.fillStyle = "#e5c595"; c.fillRect(0,246,W,2);
  c.fillStyle = "#d0b38b";
  for (let x = -(distance % 101); x < W; x += 101) {
    c.fillRect(x+9,278,12,2); c.fillRect(x+58,299,5,2);
    c.fillRect(x+63,297,3,2);
  }
}

function obstacle(c, o) {
  c.save();
  c.translate(o.x, GROUND);
  const w = o.width, h = o.height;
  if (o.kind === "puddle") {
    oval(c,w/2,-1,w/2,4,"#527c88"); oval(c,w/2,-2,w/2-2,3,"#65b9c9");
    oval(c,w*0.4,-3,8,1,"#e3f6eb"); oval(c,w*0.72,-1,4,0.8,"#d4ece5");
  } else if (o.kind === "cone") {
    shape(c,ink,[[1,-3],[w*0.42,-h],[w*0.58,-h],[w-1,-3]]);
    shape(c,"#e7684b",[[3,-3],[w*0.45,2-h],[w*0.55,2-h],[w-3,-3]]);
    shape(c,cream,[[7,-13],[9,-19],[15,-19],[17,-13]]);
    sign(c,-1,-4,w+2,5,ink);
  } else {
    c.lineJoin = "round"; c.lineCap = "round";
    c.beginPath(); c.moveTo(3,-2); c.lineTo(16,-9); c.lineTo(26,-8); c.lineTo(w-2,-14);
    c.moveTo(21,-8); c.lineTo(17,-h+1); c.moveTo(31,-10); c.lineTo(32,-18);
    c.strokeStyle = "#614b41"; c.lineWidth = 6; c.stroke();
    c.strokeStyle = "#ae8162"; c.lineWidth = 2.5; c.stroke();
    oval(c,34,-18,4,2.4,"#658a5b");
  }
  c.restore();
}

export function paint(c, run, sprite, background, best) {
  c.drawImage(background, 0, 0, W, H);
  park(c, run.distance);
  const ready = run.mode === "ready";
  const w = ready ? 144 : RUNNER_W, scale = w / 200, x = ready ? 56 : RUNNER_X;
  const lift = run.height;
  oval(c,x+w*0.52,GROUND+1, w*0.46*(1-lift/250),3,"rgba(57,60,46,.2)");
  for (const o of run.road) obstacle(c, o);
  const pose = lift > 1 ? 4 : Math.floor(run.distance / 16) % 4;
  c.drawImage(sprite, pose*200,0,200,160, x,GROUND-lift-154*scale,w,160*scale);

  if (ready) {
    text(c,"Voziček hop!",300,107,29,ink,"center");
    sign(c,338,146,114,34,ink);
    text(c,"START →",395,170,20,cream,"center",true);
  } else if (run.mode !== "running") {
    sign(c,193,90,214,56,ink);
    text(c,run.mode === "over" ? "Konec teka" : "Premor",300,116,22,cream,"center");
    text(c,run.mode === "over" ? "Še en tek ↻" : "Nadaljuj ▸",300,135,13,"#ffe096","center",true);
  }

  // The HUD is part of the canvas and stays in the same place in all states.
  sign(c,11,11,145,35,ink);
  text(c,"OVIRE",23,34,14,"#d2e7db","left",true);
  text(c,String(run.cleared),145,35,21,"#ffe096","right",true);
  sign(c,W-160,11,149,35,ink);
  text(c,"REKORD",W-148,34,14,"#d2e7db","left",true);
  text(c,String(best),W-22,35,21,"#ffe096","right",true);
  text(c,Math.floor(run.distance / 12) + " m",W/2,35,18,ink,"center",true);
}
