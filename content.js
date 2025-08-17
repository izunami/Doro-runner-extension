// Doro Runner content script (v1.0.2) with robust global toggle
const STORAGE_KEY = 'doroEnabled';

// Only for HTML docs
if (!document.contentType || /html/i.test(document.contentType)) {
  (async () => {
    const enabled = await getEnabled();
    if (enabled) injectIfNeeded();
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'sync' || !changes[STORAGE_KEY]) return;
        const val = !!changes[STORAGE_KEY].newValue;
        if (val) injectIfNeeded();
        else removeIfExists();
      });
    } catch (e) {}
  })();
}

function getEnabled(){
  return new Promise(resolve => {
    try { chrome.storage.sync.get({[STORAGE_KEY]: true}, v => resolve(!!v[STORAGE_KEY])); }
    catch(e){ resolve(true); }
  });
}

function injectIfNeeded(){
  if (document.getElementById('doro-runner-host')) return; // already present
  // Create host & shadow root
  const host = document.createElement('div');
  host.id = 'doro-runner-host';
  host.style.position = 'fixed';
  host.style.top = '0';
  host.style.left = '0';
  host.style.zIndex = '2147483647';
  host.style.pointerEvents = 'none';
  document.documentElement.appendChild(host);
  const root = host.attachShadow({mode: 'open'});

  const style = document.createElement('style');
  style.textContent = `
    #doro {
      position: fixed; left: 40px; top: 40px;
      width: 96px; height: 96px;
      pointer-events: auto; user-select: none;
      z-index: 9999;
      filter: drop-shadow(0 6px 10px rgba(0,0,0,.25));
      transform: translate3d(0,0,0);
      will-change: transform;
    }
    #doro-bubble {
      position: fixed;
      max-width: 300px;
      background: rgba(255,255,255,.92);
      color: #111;
      font-size: 15px;
      padding: 10px 14px;
      border-radius: 12px;
      box-shadow: 0 8px 22px rgba(0,0,0,.28);
      line-height: 1.55;
      z-index: 10000;
      opacity: 0;
      pointer-events: none;
      transition: opacity .18s ease, transform .18s ease;
      white-space: normal;
      transform: translate3d(0,0,0);
      backdrop-filter: saturate(120%) blur(4px);
      text-shadow: 0 1px 0 rgba(255,255,255,.35);
    }
    :host-context(html[data-theme="dark"]) #doro-bubble {
      background: rgba(34,34,34,.92);
      color: #eee;
      text-shadow: 0 1px 0 rgba(0,0,0,.35);
    }
    #doro-bubble.show { opacity: 1; }
    #doro-bubble::after { content:""; position:absolute; width:0; height:0; border:8px solid transparent; }
    #doro-bubble.tail-top::after    { top:-16px; left:20px; border-bottom-color:#fff; }
    #doro-bubble.tail-bottom::after { bottom:-16px; left:20px; border-top-color:#fff; }
    #doro-bubble.tail-left::after   { right:-16px; top:12px; border-left-color:#fff; }
    #doro-bubble.tail-right::after  { left:-16px; top:12px; border-right-color:#fff; }
    :host-context(html[data-theme="dark"]) #doro-bubble.tail-top::after    { border-bottom-color:#222; }
    :host-context(html[data-theme="dark"]) #doro-bubble.tail-bottom::after { border-top-color:#222; }
    :host-context(html[data-theme="dark"]) #doro-bubble.tail-left::after   { border-left-color:#222; }
    :host-context(html[data-theme="dark"]) #doro-bubble.tail-right::after  { border-right-color:#222; }
    @media (prefers-reduced-motion: reduce) { #doro { display: none !important; } }
  `;
  root.appendChild(style);

  const img = document.createElement('img');
  img.id = 'doro';
  img.alt = 'pet gif';
  img.setAttribute('aria-hidden','true');
  img.src = chrome.runtime.getURL('doro.gif');
  root.appendChild(img);

  const bubble = document.createElement('div');
  bubble.id = 'doro-bubble';
  bubble.setAttribute('role','status');
  bubble.setAttribute('aria-live','polite');
  root.appendChild(bubble);

  // ===== Config =====
  const BASE_SIZE = 96, MOBILE_SIZE = 64;
  let SIZE = BASE_SIZE;
  const BASE_SPEED=0.18, NOISE=0.00030, MAX_SPEED=0.38;
  const EDGE_PADDING=8, REPEL_RADIUS=150, REPEL_FORCE=0.03;
  const HOVER_BOOST=1.03, HOVER_DURATION=340;
  const STEP_MS=8, MAX_CATCHUP_STEPS=8;
  const TALK_SPEED_SCALE=0.30, TALK_MAX_SCALE=0.45;
  const BUBBLE_MS=2500, HOVER_INTERVAL=2500, TAIL_COUNT=2, BUBBLE_OFFSET=12;
  const DEFAULT_FACE='left', FACE_DEADZONE=0.10;

  function updateSize(){ SIZE = (innerWidth<=768)?MOBILE_SIZE:BASE_SIZE; img.width = img.height = SIZE; }
  updateSize();
  const onResize = () => {
    x = Math.max(EDGE_PADDING, Math.min(x, innerWidth  - SIZE - EDGE_PADDING));
    y = Math.max(EDGE_PADDING, Math.min(y, innerHeight - SIZE - EDGE_PADDING));
    updateSize();
  };
  window.addEventListener('resize', onResize, {passive:true});

  // ===== Lines =====
  const lines={
    cute:["Nyaa~ bắt được Doro chưa nào?","Mou~ đừng dí nữa mà~","Bắt Doro đi, nếu dám đó!","Doro chạy nhanh như gió nè~","A… sugoi! Doro né được rồi!"],
    cool:["Tốc độ chính là sức mạnh của ta!","Nếu muốn đuổi theo… hãy cố hơn đi!","Một khi Doro đã chạy… không gì cản nổi!","Đây… mới là tốc độ thật sự!","Ta không chạy trốn… chỉ đang tiến lên phía trước!"],
    troll:["Thôi thôi, đừng dí nữa… Doro còn non nước lắm!","Chạy riết rồi sắp hết stamina rồi đó nha~","Ủa dí chi, có thưởng hả?","Đứng lại đi! …À nhầm, thôi để Doro chạy tiếp 😏","Ai cho tui ly trà sữa với, chạy xỉu luôn rồi! 🧋"]
  };
  const groups=Object.keys(lines); let lastLine="";
  function randomLine(){ const g=groups[Math.floor(Math.random()*groups.length)]; const arr=lines[g]; let pick=arr[Math.floor(Math.random()*arr.length)]; if(arr.length>1){let safe=6; while(pick===lastLine&&safe-->0) pick=arr[Math.floor(Math.random()*arr.length)];} lastLine=pick; return pick; }

  // ===== Movement state =====
  let x=40, y=40;
  let vx=(Math.random()*2-1)*BASE_SPEED;
  let vy=(Math.random()*2-1)*BASE_SPEED;
  img.style.transform = `translate3d(${x}px, ${y}px, 0) scaleX(${(DEFAULT_FACE==='left') ? 1 : -1})`;
  let mouse={x:-9999,y:-9999}, hoverBoostUntil=0;
  let bubbleHideTo=null, hoverInterval=null, tailTimeouts=[];
  function clearTail(){ tailTimeouts.forEach(t=>clearTimeout(t)); tailTimeouts=[]; }
  function isBubbleVisible(){ return bubble.classList.contains('show'); }

  function placeBubble(){
    const rect = img.getBoundingClientRect();
    const bw = Math.max(bubble.offsetWidth||240,180);
    const bh = Math.max(bubble.offsetHeight||60,40);
    const centerX = rect.left + rect.width/2;
    const headTop=rect.top, headBot=rect.bottom;
    const mtx = getComputedStyle(img).transform;
    const facingRight = mtx.includes('matrix(-1') ? false : true;
    const candidates=[
      {x: centerX + (facingRight? rect.width*0.25 : -rect.width*0.25), y: headTop - BUBBLE_OFFSET - bh, tail:'tail-bottom'},
      {x: centerX + (facingRight? rect.width*0.25 : -rect.width*0.25), y: headBot + BUBBLE_OFFSET, tail:'tail-top'},
      {x: rect.left - BUBBLE_OFFSET - bw, y: headTop + rect.height*0.15, tail:'tail-right'},
      {x: rect.right + BUBBLE_OFFSET, y: headTop + rect.height*0.15, tail:'tail-left'}
    ];
    let pick=null;
    for(const c of candidates){
      const okX=c.x>=8 && c.x+bw<=innerWidth-8;
      const okY=c.y>=8 && c.y+bh<=innerHeight-8;
      if(okX&&okY){ pick=c; break; }
    }
    if(!pick){ pick=candidates[0]; pick.x=Math.min(Math.max(8,pick.x), innerWidth-bw-8); pick.y=Math.min(Math.max(8,pick.y), innerHeight-bh-8); }
    bubble.style.left=pick.x+'px'; bubble.style.top=pick.y+'px';
    bubble.classList.remove('tail-top','tail-bottom','tail-left','tail-right'); bubble.classList.add(pick.tail);
  }

  function showBubble(text=randomLine()){
    bubble.textContent=text; placeBubble(); bubble.classList.add('show');
    if (bubbleHideTo) clearTimeout(bubbleHideTo);
    bubbleHideTo = setTimeout(()=>{ bubble.classList.remove('show'); bubbleHideTo=null; }, 2500);
  }

  // Events
  const onMouseMove = e => { mouse.x=e.clientX; mouse.y=e.clientY; };
  const onMouseLeave = () => { mouse.x=-9999; mouse.y=-9999; };
  window.addEventListener('mousemove', onMouseMove, {passive:true});
  window.addEventListener('mouseleave', onMouseLeave, {passive:true});
  window.addEventListener('touchmove', e=>{ const t=e.touches[0]; if(t){ mouse.x=t.clientX; mouse.y=t.clientY; }}, {passive:true});
  img.addEventListener('dragstart', e=> e.preventDefault());
  img.addEventListener('mouseenter', ()=>{
    hoverBoostUntil = performance.now() + 340;
    clearInterval(hoverInterval); clearTail(); showBubble();
    hoverInterval = setInterval(showBubble, 2500);
  });
  img.addEventListener('mouseleave', ()=>{
    clearInterval(hoverInterval); hoverInterval=null; clearTail();
    for(let i=1;i<=2;i++){ tailTimeouts.push(setTimeout(()=>showBubble(), i*2500)); }
  });

  // Loop
  let prev=performance.now(), acc=0;
  function physicsStep(step){
    const talking=isBubbleVisible();
    const speedScale = talking?0.30:1;
    const maxScale   = talking?0.45:1;
    let vxLocal=vx, vyLocal=vy;
    vxLocal += (Math.random()-0.5)*0.00030*step*speedScale;
    vyLocal += (Math.random()-0.5)*0.00030*step*speedScale;
    const cx=x+SIZE/2, cy=y+SIZE/2; const dx=cx-mouse.x, dy=cy-mouse.y; const dist=Math.hypot(dx,dy);
    if(dist<150){ const f=(1-dist/150)*0.03*speedScale; const inv=dist||1; vxLocal+=(dx/inv)*f*step; vyLocal+=(dy/inv)*f*step; }
    if(performance.now()<hoverBoostUntil){ const inv=Math.hypot(dx,dy)||1; vxLocal+=(dx/inv)*1.03*0.006*step*speedScale; vyLocal+=(dy/inv)*1.03*0.006*step*speedScale; }
    const invv=Math.hypot(vxLocal,vyLocal)||1; vxLocal+=(vxLocal/invv)*0.18*0.001*step*speedScale; vyLocal+=(vyLocal/invv)*0.18*0.001*step*speedScale;
    const sp=Math.hypot(vxLocal,vyLocal); const maxV=0.38*maxScale; if(sp>maxV){ vxLocal=vxLocal/sp*maxV; vyLocal=vyLocal/sp*maxV; }
    x+=vxLocal*step; y+=vyLocal*step; vx=vxLocal; vy=vyLocal;
    const vw=innerWidth, vh=innerHeight;
    if(x<8){ x=8; vx=Math.abs(vx); } if(y<8){ y=8; vy=Math.abs(vy); }
    if(x>vw-SIZE-8){ x=vw-SIZE-8; vx=-Math.abs(vx); } if(y>vh-SIZE-8){ y=vh-SIZE-8; vy=-Math.abs(vy); }
    const mtx=getComputedStyle(img).transform; let targetScaleX=(mtx.includes('matrix(-1')?-1:1);
    if(vx>0.10) targetScaleX=(DEFAULT_FACE==='right')?1:-1;
    if(vx<-0.10) targetScaleX=(DEFAULT_FACE==='right')?-1:1;
    img.style.transform=`translate3d(${x}px, ${y}px, 0) scaleX(${targetScaleX})`;
    if(talking) placeBubble();
  }
  function loop(now){ const dt=Math.min(40, now-prev); prev=now; acc+=dt; let safety=0;
    while(acc>=8 && safety++<8){ physicsStep(8); acc-=8; } requestAnimationFrame(loop);
  } requestAnimationFrame(loop);

  // Expose cleanup via dataset flag
  host.dataset.doro = '1';
}

function removeIfExists(){
  const host = document.getElementById('doro-runner-host');
  if (host) try { host.remove(); } catch(e){}
}
