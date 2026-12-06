import {W,H,CAPACITY,newFlight,lift,drop,pause,advance} from "./flight.mjs";
import {makeScenery,paint} from "./scene.mjs";

const local = path => new URL(path, import.meta.url).href;
let art, spritePromise, best = 0;
function sleigh() {
  if (!spritePromise) spritePromise = new Promise((resolve,reject) => {
    const img = new Image();
    img.onload = () => {
      const sheet = document.createElement("canvas");
      sheet.width=400; sheet.height=176;
      sheet.getContext("2d").drawImage(img,0,0,400,176);
      resolve(sheet);
    };
    img.onerror = () => { spritePromise = null; reject(new Error("sleigh")); };
    img.src=local("../../images/games/bozicna-vprega.svg");
  });
  return spritePromise;
}

class SantaPost extends HTMLElement {
  connectedCallback() {
    if (this.dispose) return;
    if (!document.getElementById("santa-post-style")) {
      const l=document.createElement("link");
      l.id="santa-post-style"; l.rel="stylesheet"; l.href=local("game.css"); document.head.append(l);
    }
    const drawer=this.closest("#site-drawer"), heading=drawer?"h2":"h1";
    this.innerHTML=`
      <${heading} class="post-sr"${drawer?' id="site-drawer-title"':''}>Božična zračna pošta</${heading}>
      <div class="post-field">
        <canvas width="${W}" height="${H}" tabindex="0" role="button" aria-label="Začni" aria-describedby="post-keys" aria-keyshortcuts="ArrowUp Space ArrowDown P"></canvas>
        <button class="post-pause" type="button" aria-label="Premor" title="Premor (P)" hidden>Ⅱ</button>
        <div class="post-intro">
          <p class="post-how"><span class="post-keyhint">Drži ↑ za dvig, s presledkom spusti darilo.</span><span class="post-touchhint">Za dvig drži levo polovico zaslona. Za darilo tapni desno.</span><br>Ujemi darila, ciljaj v dimnike in se izogni sovam.</p>
          <button type="button" class="post-start" disabled>Pripravljamo sani …</button>
        </div>
      </div>
      <span class="post-sr" id="post-keys">Za dvig drži puščico gor ali levo polovico igralnega polja. Za spust darila pritisni presledek ali puščico dol ali tapni desno polovico igralnega polja. Za premor pritisni P.</span>
      <span class="post-sr" role="status" aria-atomic="true"></span>`;
    const q=s=>this.querySelector(s), canvas=q("canvas"), c=canvas.getContext("2d"),
      start=q(".post-start"), intro=q(".post-intro"), how=q(".post-how"),
      stop=q(".post-pause"), status=q("[role=status]");
    const ac=new AbortController(), held=new Set();
    const on=(el,ev,fn)=>el.addEventListener(ev,fn,{signal:ac.signal});
    let s=newFlight(), sprite, raf=0, last=null, failed=false;
    const draw=()=>{ if(sprite) paint(c,s,art,sprite,best); };
    const resize=()=>{
      const ratio=Math.min(2,(window.devicePixelRatio||1)*(canvas.clientWidth||W)/W);
      const width=Math.max(1,Math.round(W*ratio)),height=Math.max(1,Math.round(H*ratio));
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
      c.setTransform(width/W,0,0,height/H,0,0);draw();
    };
    function sync(){
      const running=s.mode==="flying";
      stop.hidden=!running; intro.hidden=running;
      how.hidden=s.mode!=="ready"||failed;
      start.textContent=failed?"Poskusi znova":{ready:"Začni",paused:"Nadaljuj",over:"Igraj znova",flying:""}[s.mode];
      canvas.setAttribute("aria-label",running?"Spusti darilo":start.textContent);
      const msg=failed?"Sani se niso naložile. Poskusi znova.":
        `${s.mode==="over"?"Konec vožnje. ":s.mode==="paused"?"Premor. ":""}Točke: ${s.score}. Darila: ${s.stock} od ${CAPACITY}.`;
      if(status.textContent!==msg)status.textContent=msg;
    }
    function frame(t){
      raf=0;if(s.mode!=="flying"||ac.signal.aborted)return;
      const stock=s.stock,score=s.score;
      if(last!==null)advance(s,Math.min(.08,(t-last)/1000));
      last=t;best=Math.max(best,s.score);
      if(s.mode!=="flying"){held.clear();sync();}
      else if(stock!==s.stock||score!==s.score)sync();
      draw();if(s.mode==="flying")raf=requestAnimationFrame(frame);
    }
    const run=()=>{last=null;if(!raf)raf=requestAnimationFrame(frame);};
    function toggle(){
      if(s.mode!=="paused"&&s.mode!=="flying")return;
      pause(s);held.clear();cancelAnimationFrame(raf);raf=0;last=null;
      if(s.mode==="flying")run();
      sync();draw();
    }
    function begin(){
      if(failed){load();return;}
      if(!sprite)return;
      if(s.mode==="paused"){toggle();return;}
      if(s.mode==="over")s=newFlight();
      if(s.mode!=="ready")return;
      lift(s,true);lift(s,false);sync();draw();run();
    }
    function press(id){
      if(s.mode!=="flying")begin();
      if(s.mode!=="flying")return;
      held.add(id);lift(s,true);
    }
    function release(id){held.delete(id);if(!held.size)lift(s,false);}
    function send(){if(drop(s)){sync();draw();}}
    function focus(){canvas.focus({preventScroll:true});}
    function activate(){if(s.mode==="flying")send();else begin();}
    on(canvas,"pointerdown",e=>{
      if(e.button!==0)return;
      e.preventDefault();focus();
      const {left,width}=canvas.getBoundingClientRect();
      if(e.clientX>=left+width/2){activate();return;}
      canvas.setPointerCapture(e.pointerId);press(e.pointerId);
    });
    for(const type of ["pointerup","lostpointercapture","pointercancel"])
      on(canvas,type,e=>{if(held.has(e.pointerId))release(e.pointerId);});
    on(canvas,"click",e=>{if(e.detail===0)activate();});
    on(start,"click",()=>{focus();begin();});
    on(stop,"click",()=>{focus();toggle();});
    on(this,"keydown",e=>{
      if(e.altKey||e.metaKey||e.ctrlKey)return;
      if(e.code==="KeyP"){e.preventDefault();if(!e.repeat)toggle();return;}
      if(e.code==="ArrowUp"){e.preventDefault();if(!e.repeat)press("key");return;}
      if(e.code!=="ArrowDown"&&!(e.target===canvas&&(e.code==="Space"||e.code==="Enter")))return;
      e.preventDefault();if(e.repeat)return;
      activate();
    });
    on(window,"keyup",e=>{if(e.code==="ArrowUp")release("key");});
    const suspend=()=>{if(s.mode==="flying")toggle();};
    on(window,"blur",suspend);
    on(document,"visibilitychange",()=>{if(document.hidden)suspend();});
    if(drawer)on(document,"site-drawer:close",()=>this.disconnectedCallback());
    const ro=typeof ResizeObserver==="function"?new ResizeObserver(resize):null;
    if(ro)ro.observe(canvas);else on(window,"resize",resize);
    this.dispose=()=>{ac.abort();ro?.disconnect();cancelAnimationFrame(raf);held.clear();};
    async function load(){
      failed=false;start.disabled=true;start.textContent="Pripravljamo sani …";
      try{
        const img=await sleigh();if(ac.signal.aborted)return;
        sprite=img;art??=makeScenery();resize();sync();start.disabled=false;
        if(!drawer||drawer.contains(document.activeElement))focus();
      }catch{
        if(ac.signal.aborted)return;
        failed=true;sync();start.disabled=false;
      }
    }
    load();
  }
  disconnectedCallback(){this.dispose?.();this.dispose=null;}
}
if(!customElements.get("santa-post"))customElements.define("santa-post",SantaPost);
