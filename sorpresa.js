// ==================== CONFIG ====================
const CANVAS = document.getElementById('fx');
const CTX = CANVAS.getContext('2d');

let W = CANVAS.width  = window.innerWidth;
let H = CANVAS.height = window.innerHeight;

const NUM_PARTICLES = Math.min(1600, Math.floor((W*H)/900)); // escala según pantalla
const FLOAT_TIME = 2500;      // ms flotando antes de formar corazón
const TO_HEART_TIME = 4000;   // ms para migrar al corazón
const TO_TEXT_DELAY = 4200;   // ms después de corazón para formar texto
const HEART_SCALE = 0.78;     // tamaño relativo del corazón grande
const TEXT_MESSAGE = '¿Me puedes perdonar, por favor?';
const TEXT_FONT = 'bold 64px Arial, sans-serif'; // se ajusta a pantalla
const POINT_GAP = 7;          // densidad de muestreo de puntos (menor = más denso)
const HEART_COLOR = { r:255, g:80,  b:130 }; // base rosada
const ALPHA = 0.88;

const particles = [];
let heartPoints = [];
let textPoints  = [];

const OFF = document.createElement('canvas');
const OFFCTX = OFF.getContext('2d');

// ==================== UTILS ====================
function rand(a,b){ return a + Math.random()*(b-a) }
function clamp(v, a, b){ return Math.max(a, Math.min(b, v)) }

function drawHeartPath(ctx, cx, cy, size){
  // corazón “clásico” con curvas
  const s = size;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 0.3*s);
  ctx.bezierCurveTo(cx + 0.5*s, cy - 1.1*s, cx + 1.6*s, cy + 0.1*s, cx, cy + 0.9*s);
  ctx.bezierCurveTo(cx - 1.6*s, cy + 0.1*s, cx - 0.5*s, cy - 1.1*s, cx, cy - 0.3*s);
  ctx.closePath();
}

function sampleShapeToPoints(drawFn, gap){
  OFF.width = W; OFF.height = H;
  OFFCTX.clearRect(0,0,W,H);
  drawFn(OFFCTX);
  OFFCTX.fillStyle = '#000';
  OFFCTX.fill();
  const img = OFFCTX.getImageData(0,0,W,H).data;
  const pts = [];
  for(let y=0; y<H; y+=gap){
    for(let x=0; x<W; x+=gap){
      const i = (y*W + x)*4 + 3; // alpha
      if(img[i] > 10) pts.push({x, y});
    }
  }
  return pts;
}

function makeHeartPoints(){
  const cx = W/2, cy = H/2;
  const size = Math.min(W, H) * 0.35 * HEART_SCALE;
  const fn = (c)=>{
    drawHeartPath(c, cx, cy, size);
  };
  return sampleShapeToPoints(fn, POINT_GAP);
}

function makeTextPoints(text){
  OFF.width = W; OFF.height = H;
  OFFCTX.clearRect(0,0,W,H);

  // Ajuste de tamaño de letra según ancho
  const base = Math.min(64, Math.max(36, Math.floor(W/23)));
  OFFCTX.font = `900 ${base}px Arial, sans-serif`;
  OFFCTX.textAlign = 'center';
  OFFCTX.textBaseline = 'middle';

  const lines = wrapText(text, OFFCTX, W*0.8);
  const totalHeight = lines.length * base * 1.2;

  let y = H/2 - totalHeight/2;
  OFFCTX.fillStyle = '#000';
  for(const line of lines){
    OFFCTX.fillText(line, W/2, y);
    y += base * 1.2;
  }
  const img = OFFCTX.getImageData(0,0,W,H).data;
  const pts = [];
  for(let yy=0; yy<H; yy+=POINT_GAP){
    for(let xx=0; xx<W; xx+=POINT_GAP){
      const i = (yy*W + xx)*4 + 3;
      if(img[i] > 10) pts.push({x:xx, y:yy});
    }
  }
  return pts;
}

function wrapText(text, ctx, maxWidth){
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for(const w of words){
    const test = (line? (line+' ') : '') + w;
    const wWidth = ctx.measureText(test).width;
    if(wWidth > maxWidth && line){
      lines.push(line);
      line = w;
    }else{
      line = test;
    }
  }
  if(line) lines.push(line);
  // Máximo 3 líneas
  if(lines.length > 3){
    // re-empacar forzando 3
    const target = Math.ceil(words.length / 3);
    const re = [words.slice(0,target).join(' '), words.slice(target,2*target).join(' '), words.slice(2*target).join(' ')];
    return re.filter(Boolean);
  }
  return lines;
}

function heartColor(){
  // pequeñas variaciones
  const d = 25;
  const r = clamp(HEART_COLOR.r + (Math.random()*d - d/2), 200, 255);
  const g = clamp(HEART_COLOR.g + (Math.random()*d - d/2), 30, 140);
  const b = clamp(HEART_COLOR.b + (Math.random()*d - d/2), 90, 200);
  return `rgba(${r|0},${g|0},${b|0},${ALPHA})`;
}

function drawSmallHeart(ctx, x, y, size, rot=0, color='rgba(255,80,130,0.9)'){
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const s = size;
  ctx.beginPath();
  ctx.moveTo(0, -0.3*s);
  ctx.bezierCurveTo(0.5*s, -1.1*s, 1.6*s, 0.1*s, 0, 0.9*s);
  ctx.bezierCurveTo(-1.6*s, 0.1*s, -0.5*s, -1.1*s, 0, -0.3*s);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

// ==================== PARTICULAS ====================
class Particle{
  constructor(){
    this.reset(true);
  }
  reset(initial=false){
    // Empieza desde abajo
    this.x = rand(0, W);
    this.y = H + rand(10, 150);
    this.vx = rand(-0.3, 0.3);
    this.vy = rand(-1.8, -0.9);
    this.ax = 0;
    this.ay = -0.002;
    this.size = rand(3, 7);
    this.rot = rand(-0.6, 0.6);
    this.rotv = rand(-0.01, 0.01);
    this.color = heartColor();
    this.state = 'float'; // 'float' -> 'toHeart' -> 'toText'
    this.target = null;
    this.birth = performance.now();
    if(initial){
      // algunos ya en pantalla
      this.y = rand(H*0.35, H+80);
    }
  }
  update(dt, t){
    if(this.state === 'float'){
      this.vx += Math.sin((t + this.x)*0.0015) * 0.0005; // ondulación
      this.vy += this.ay * dt;
      this.x  += this.vx * dt;
      this.y  += this.vy * dt;
      this.rot += this.rotv * dt;

      if(this.y < -50){ this.reset(); }

    }else{
      if(this.target){
        const k = 0.0022;         // rigidez
        const dmp = 0.90;         // amortiguamiento
        const dx = this.target.x - this.x;
        const dy = this.target.y - this.y;
        this.vx = (this.vx + dx * k * dt) * dmp;
        this.vy = (this.vy + dy * k * dt) * dmp;
        this.x += this.vx;
        this.y += this.vy;
        this.rot *= 0.98;
      }
    }
  }
  draw(ctx){
    drawSmallHeart(ctx, this.x, this.y, this.size, this.rot, this.color);
  }
}

// ==================== SETUP ====================
function resize(){
  W = CANVAS.width  = window.innerWidth;
  H = CANVAS.height = window.innerHeight;
  heartPoints = makeHeartPoints();
  textPoints  = makeTextPoints(TEXT_MESSAGE);
}
resize();
window.addEventListener('resize', resize);

for(let i=0;i<NUM_PARTICLES;i++){
  particles.push(new Particle());
}

// Asignación de objetivos (corazón y luego texto)
function assignTargetsToShape(points){
  // Mezclamos puntos para distribución más orgánica
  const pts = points.slice();
  for(let i=pts.length-1;i>0;i--){
    const j = (Math.random()*(i+1))|0;
    [pts[i], pts[j]] = [pts[j], pts[i]];
  }
  const count = Math.min(NUM_PARTICLES, pts.length);
  for(let i=0;i<count;i++){
    particles[i].state = 'toHeart';
    particles[i].target = pts[i];
  }
}

function reassignToText(points){
  const pts = points.slice();
  for(let i=pts.length-1;i>0;i--){
    const j = (Math.random()*(i+1))|0;
    [pts[i], pts[j]] = [pts[j], pts[i]];
  }
  const count = Math.min(NUM_PARTICLES, pts.length);
  for(let i=0;i<count;i++){
    particles[i].state = 'toText';
    particles[i].target = pts[i];
    particles[i].size = rand(3,6);
  }
}

// Timeline: primero flotan, luego forman corazón, luego texto
setTimeout(()=> assignTargetsToShape(heartPoints), FLOAT_TIME);
setTimeout(()=> reassignToText(textPoints), FLOAT_TIME + TO_HEART_TIME + TO_TEXT_DELAY);

// ==================== LOOP ====================
let last = performance.now();
function loop(now){
  const dt = Math.min(32, now - last);
  last = now;

  CTX.clearRect(0,0,W,H);

  // Glow de fondo suave
  const grd = CTX.createRadialGradient(W/2, H*0.8, 80, W/2, H*0.4, Math.max(W,H)*0.9);
  grd.addColorStop(0, 'rgba(255,180,210,0.10)');
  grd.addColorStop(1, 'rgba(255,180,210,0.0)');
  CTX.fillStyle = grd;
  CTX.fillRect(0,0,W,H);

  for(const p of particles){
    p.update(dt, now);
    p.draw(CTX);
  }

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
