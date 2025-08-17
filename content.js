
(() => {
  // Avoid double-inject
  if (window.__doroRunnerInjected) return;
  window.__doroRunnerInjected = true;

  // Only inject into HTML documents
  if (document.contentType && !/html/i.test(document.contentType)) return;

  // Create host & shadow root for style isolation
  const host = document.createElement('div');
  host.id = 'doro-runner-host';
  host.style.position = 'fixed';
  host.style.top = '0';
  host.style.left = '0';
  host.style.zIndex = '2147483647'; // ensure on top
  host.style.pointerEvents = 'none'; // container ignores, inner elements re-enable
  document.documentElement.appendChild(host);
  const root = host.attachShadow({ mode: 'open' });

  // Build style
  const style = document.createElement('style');
  style.textContent = `
    /* 🐾 Doro Runner (high-FPS + fixed timestep + readable bubble + responsive size) */
    #doro {
      position: fixed; left: 40px; top: 40px;
      width: 96px; height: 96px;
      pointer-events: auto; user-select: none;
      z-index: 9999;
      filter: drop-shadow(0 6px 10px rgba(0,0,0,.25));
      transform: translate3d(0,0,0);
      will-change: transform;
    }
    /* Bubble chat + tail */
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
    #doro-bubble::after {
      content: ""; position: absolute; width: 0; height: 0;
      border: 8px solid transparent;
    }
    #doro-bubble.tail-top::after    { top: -16px;    left: 20px; border-bottom-color: #fff; }
    #doro-bubble.tail-bottom::after { bottom: -16px; left: 20px; border-top-color:    #fff; }
    #doro-bubble.tail-left::after   { right: -16px;  top: 12px;  border-left-color:  #fff; }
    #doro-bubble.tail-right::after  { left: -16px;   top: 12px;  border-right-color: #fff; }
    :host-context(html[data-theme="dark"]) #doro-bubble.tail-top::after    { border-bottom-color:#222; }
    :host-context(html[data-theme="dark"]) #doro-bubble.tail-bottom::after { border-top-color:#222; }
    :host-context(html[data-theme="dark"]) #doro-bubble.tail-left::after   { border-left-color:#222; }
    :host-context(html[data-theme="dark"]) #doro-bubble.tail-right::after  { border-right-color:#222; }
    @media (prefers-reduced-motion: reduce) {
      #doro { display:none !important; }
    }
  `;
  root.appendChild(style);

  // Create elements
  const img = document.createElement('img');
  img.id = 'doro';
  img.alt = 'pet gif';
  img.setAttribute('aria-hidden', 'true');
  img.src = chrome.runtime.getURL('doro.gif'); // load packaged asset
  root.appendChild(img);

  const bubble = document.createElement('div');
  bubble.id = 'doro-bubble';
  bubble.setAttribute('role','status');
  bubble.setAttribute('aria-live','polite');
  root.appendChild(bubble);

  // ===== Config =====
  const GIF_SRC = img.src;
  const BASE_SIZE = 96;             
  const MOBILE_SIZE = 64;           
  let SIZE = BASE_SIZE;

  const BASE_SPEED = 0.18;
  const NOISE = 0.00030;
  const MAX_SPEED = 0.38;
  const EDGE_PADDING = 8;
  const REPEL_RADIUS = 150;
  const REPEL_FORCE = 0.03;
  const HOVER_BOOST = 1.03;
  const HOVER_DURATION = 340;

  const STEP_MS = 8;                
  const MAX_CATCHUP_STEPS = 8;      

  const TALK_SPEED_SCALE = 0.30;    
  const TALK_MAX_SCALE   = 0.45;    

  const BUBBLE_MS = 2500;           
  const HOVER_INTERVAL = 2500;      
  const TAIL_COUNT = 2;             
  const BUBBLE_OFFSET = 12;         

  const DEFAULT_FACE = 'left';      
  const FACE_DEADZONE = 0.10;

  // Responsive size
  function updateSize() {
    if (window.innerWidth <= 768) {
      SIZE = MOBILE_SIZE;
    } else {
      SIZE = BASE_SIZE;
    }
    img.width = img.height = SIZE;
  }
  updateSize();
  window.addEventListener('resize', updateSize, {passive:true});

  // ===== Thoại =====
  const lines = {
    cute: [
      "Nyaa~ bắt được Doro chưa nào?",
      "Mou~ đừng dí nữa mà~",
      "Bắt Doro đi, nếu dám đó!",
      "Doro chạy nhanh như gió nè~",
      "A… sugoi! Doro né được rồi!"
    ],
    cool: [
      "Tốc độ chính là sức mạnh của ta!",
      "Nếu muốn đuổi theo… hãy cố hơn đi!",
      "Một khi Doro đã chạy… không gì cản nổi!",
      "Đây… mới là tốc độ thật sự!",
      "Ta không chạy trốn… chỉ đang tiến lên phía trước!"
    ],
    troll: [
      "Thôi thôi, đừng dí nữa… Doro còn non nước lắm!",
      "Chạy riết rồi sắp hết stamina rồi đó nha~",
      "Ủa dí chi, có thưởng hả?",
      "Đứng lại đi! …À nhầm, thôi để Doro chạy tiếp 😏",
      "Ai cho tui ly trà sữa với, chạy xỉu luôn rồi! 🧋"
    ]
  };
  const groups = Object.keys(lines);
  let lastLine = "";
  function randomLine() {
    const g = groups[Math.floor(Math.random()*groups.length)];
    const arr = lines[g];
    let pick = arr[Math.floor(Math.random()*arr.length)];
    if (arr.length > 1) {
      let safe = 6;
      while (pick === lastLine && safe-- > 0) pick = arr[Math.floor(Math.random()*arr.length)];
    }
    lastLine = pick;
    return pick;
  }

  // ===== State di chuyển =====
  let x = 40, y = 40;
  let vx = (Math.random()*2-1) * BASE_SPEED;
  let vy = (Math.random()*2-1) * BASE_SPEED;
  img.style.transform = `translate3d(${x}px, ${y}px, 0) scaleX(${(DEFAULT_FACE==='left') ? 1 : -1})`;

  let mouse = { x: -9999, y: -9999 };
  let hoverBoostUntil = 0;

  const scaleWhenFacingRight = (DEFAULT_FACE === 'right') ? 1 : -1;
  const scaleWhenFacingLeft  = -scaleWhenFacingRight;

  let bubbleHideTo = null;
  let hoverInterval = null;
  let tailTimeouts = [];

  function clearTail(){ tailTimeouts.forEach(t=>clearTimeout(t)); tailTimeouts = []; }
  function isBubbleVisible(){ return bubble.classList.contains('show'); }

  function placeBubble() {
    const rect = img.getBoundingClientRect();
    const bw = Math.max(bubble.offsetWidth || 240, 180);
    const bh = Math.max(bubble.offsetHeight || 60, 40);
    const centerX = rect.left + rect.width/2;
    const headTop = rect.top;
    const headBot = rect.bottom;
    const mtx = getComputedStyle(img).transform;
    const facingRight = mtx.includes('matrix(-1') ? false : true;

    const candidates = [
      { x: centerX + (facingRight ? rect.width*0.25 : -rect.width*0.25),
        y: headTop - BUBBLE_OFFSET - bh, tail: 'tail-bottom' },
      { x: centerX + (facingRight ? rect.width*0.25 : -rect.width*0.25),
        y: headBot + BUBBLE_OFFSET, tail: 'tail-top' },
      { x: rect.left - BUBBLE_OFFSET - bw, y: headTop + rect.height*0.15, tail: 'tail-right' },
      { x: rect.right + BUBBLE_OFFSET, y: headTop + rect.height*0.15, tail: 'tail-left' }
    ];

    let pick = null;
    for (const c of candidates) {
      const okX = c.x >= 8 && c.x + bw <= innerWidth - 8;
      const okY = c.y >= 8 && c.y + bh <= innerHeight - 8;
      if (okX && okY) { pick = c; break; }
    }
    if (!pick) {
      pick = candidates[0];
      pick.x = Math.min(Math.max(8, pick.x), innerWidth - bw - 8);
      pick.y = Math.min(Math.max(8, pick.y), innerHeight - bh - 8);
    }

    bubble.style.left = pick.x + 'px';
    bubble.style.top  = pick.y + 'px';
    bubble.classList.remove('tail-top','tail-bottom','tail-left','tail-right');
    bubble.classList.add(pick.tail);
  }

  function showBubble(text = randomLine()) {
    bubble.textContent = text;
    placeBubble();
    bubble.classList.add('show');
    if (bubbleHideTo) clearTimeout(bubbleHideTo);
    bubbleHideTo = setTimeout(()=> {
      bubble.classList.remove('show');
      bubbleHideTo = null;
    }, BUBBLE_MS);
  }

  // ===== Events =====
  window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, {passive:true});
  window.addEventListener('mouseleave', () => { mouse.x = -9999; mouse.y = -9999; }, {passive:true});
  window.addEventListener('touchmove', e => { const t=e.touches[0]; if(t){ mouse.x=t.clientX; mouse.y=t.clientY; }}, {passive:true});
  img.addEventListener('dragstart', e => e.preventDefault());

  img.addEventListener('mouseenter', () => {
    hoverBoostUntil = performance.now() + HOVER_DURATION;
    clearInterval(hoverInterval);
    clearTail();
    showBubble();
    hoverInterval = setInterval(showBubble, HOVER_INTERVAL);
  });

  img.addEventListener('mouseleave', () => {
    clearInterval(hoverInterval);
    hoverInterval = null;
    clearTail();
    for (let i = 1; i <= TAIL_COUNT; i++) {
      tailTimeouts.push(setTimeout(() => showBubble(), i * BUBBLE_MS));
    }
  });

  // ===== Loop =====
  let prev = performance.now();
  let accumulator = 0;

  function physicsStep(step) {
    const talking = isBubbleVisible();
    const speedScale = talking ? TALK_SPEED_SCALE : 1;
    const maxScale   = talking ? TALK_MAX_SCALE   : 1;

    // noise
    let vxLocal = vx, vyLocal = vy;
    vxLocal += (Math.random()-0.5) * NOISE * step * speedScale;
    vyLocal += (Math.random()-0.5) * NOISE * step * speedScale;

    const cx = x + SIZE/2, cy = y + SIZE/2;
    const dx = cx - mouse.x, dy = cy - mouse.y;
    const dist = Math.hypot(dx,dy);
    if (dist < REPEL_RADIUS){
      const f = (1 - dist/REPEL_RADIUS) * REPEL_FORCE * speedScale;
      const inv = dist || 1;
      vxLocal += (dx/inv) * f * step;
      vyLocal += (dy/inv) * f * step;
    }

    if (performance.now() < hoverBoostUntil){
      const inv = Math.hypot(dx,dy) || 1;
      vxLocal += (dx/inv) * HOVER_BOOST * 0.006 * step * speedScale;
      vyLocal += (dy/inv) * HOVER_BOOST * 0.006 * step * speedScale;
    }

    const invv = Math.hypot(vxLocal,vyLocal) || 1;
    vxLocal += (vxLocal/invv) * BASE_SPEED * 0.001 * step * speedScale;
    vyLocal += (vyLocal/invv) * BASE_SPEED * 0.001 * step * speedScale;

    const maxV = MAX_SPEED * maxScale;
    const sp = Math.hypot(vxLocal,vyLocal);
    if (sp > maxV){ vxLocal = vxLocal/sp*maxV; vyLocal = vyLocal/sp*maxV; }

    x += vxLocal * step; y += vyLocal * step;
    vx = vxLocal; vy = vyLocal;

    const vw = innerWidth, vh = innerHeight;
    if (x < EDGE_PADDING){ x = EDGE_PADDING; vx = Math.abs(vx); }
    if (y < EDGE_PADDING){ y = EDGE_PADDING; vy = Math.abs(vy); }
    if (x > vw - SIZE - EDGE_PADDING){ x = vw - SIZE - EDGE_PADDING; vx = -Math.abs(vx); }
    if (y > vh - SIZE - EDGE_PADDING){ y = vh - SIZE - EDGE_PADDING; vy = -Math.abs(vy); }

    const mtx = getComputedStyle(img).transform;
    let currentScaleX = mtx.includes('matrix(-1') ? -1 : 1;
    let targetScaleX = currentScaleX;
    if (vx >  FACE_DEADZONE) targetScaleX = (DEFAULT_FACE === 'right') ? 1 : -1;
    if (vx < -FACE_DEADZONE) targetScaleX = (DEFAULT_FACE === 'right') ? -1 : 1;

    img.style.transform = `translate3d(${x}px, ${y}px, 0) scaleX(${targetScaleX})`;

    if (talking) placeBubble();
  }

  function loop(now) {
    const dt = Math.min(40, now - prev);
    prev = now;
    accumulator += dt;
    let safety = 0;
    while (accumulator >= STEP_MS && safety++ < MAX_CATCHUP_STEPS) {
      physicsStep(STEP_MS);
      accumulator -= STEP_MS;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  window.addEventListener('resize', () => {
    x = Math.max(EDGE_PADDING, Math.min(x, innerWidth  - SIZE - EDGE_PADDING));
    y = Math.max(EDGE_PADDING, Math.min(y, innerHeight - SIZE - EDGE_PADDING));
  }, {passive:true});
})();
