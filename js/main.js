import * as THREE from 'three';
import { generateDiscussion, fallbackDiscussion } from './ai.js';

// ---------- 住民 ----------
const CAST = [
  { name: 'ゲンゾウ', age: 68, job: '元猟師', personality: '頑固で口が悪いが村を思う', speech: '荒い爺言葉', pronoun: 'わし', color: 0x8a6d4b, hair: 0x9a9a9a },
  { name: 'ミサキ', age: 24, job: '診療所の看護師', personality: '冷静で観察眼が鋭い', speech: '丁寧で落ち着いた口調', pronoun: '私', color: 0xd97a9a, hair: 0x3a2418 },
  { name: 'タクミ', age: 31, job: '大工', personality: '明るく冗談が多いが肝心な所で真面目', speech: 'くだけた男言葉', pronoun: '俺', color: 0x4b7a8a, hair: 0x1c1c22 },
  { name: 'ユキエ', age: 52, job: '宿屋の女将', personality: '噂好きで世話焼き', speech: '関西弁混じり', pronoun: 'うち', color: 0xb05a7a, hair: 0x4a2c1a },
  { name: 'ソウタ', age: 19, job: '郵便配達', personality: '素直で少し臆病', speech: '若者言葉で敬語混じり', pronoun: '僕', color: 0x5a9a6d, hair: 0x2c2118 },
  { name: 'カエデ', age: 27, job: '教師', personality: '論理的で議論を整理する', speech: 'はきはきした口調', pronoun: '私', color: 0xc46a3a, hair: 0x5a3018 },
  { name: 'ジン', age: 40, job: '酒場の主人', personality: '無口で皮肉屋', speech: '短いぶっきらぼうな口調', pronoun: '俺', color: 0x555f7a, hair: 0x14141a },
  { name: 'ハナ', age: 16, job: '神社の巫女見習い', personality: '感受性が強く直感で話す', speech: '柔らかい少女の口調', pronoun: 'わたし', color: 0xe0c060, hair: 0x241812 },
];
const ROLE_JP = { wolf: '人狼', seer: '占い師', guard: '護衛', hunter: '狩人', villager: '村人' };
const ROLE_DESC = {
  wolf: '夜、村人を襲う。何回でも出撃できるが、襲うたびに目撃と悲鳴のリスクが増える。',
  seer: '夜、自分の家に籠って占い道具で占う。人狼かどうか分かる。',
  guard: '夜、守る相手の家前で見張る。近くにいなければ守れない。',
  hunter: '銃を持つ（弾2発）。夜、Fキーで正面の相手を撃てる。',
  villager: '議論と投票で人狼を見つける。夜は籠る・見回る・逃げる。襲撃に気づいたら中央の緊急の鐘を鳴らせ。',
};
const ROLE_WIN = {
  wolf: '勝利条件: 人狼の数が村側と同数以上になる',
  seer: '勝利条件: 人狼を全員処刑・射殺する',
  guard: '勝利条件: 人狼を全員処刑・射殺する',
  hunter: '勝利条件: 人狼を全員処刑・射殺する',
  villager: '勝利条件: 人狼を全員処刑・射殺する',
};
const ROLE_BG = {
  wolf: 'linear-gradient(165deg,#4a1420,#1c0a14 70%)',
  seer: 'linear-gradient(165deg,#2c1e5a,#120e2e 70%)',
  guard: 'linear-gradient(165deg,#173d2e,#0c2018 70%)',
  hunter: 'linear-gradient(165deg,#4a3410,#241806 70%)',
  villager: 'linear-gradient(165deg,#274a63,#12222f 70%)',
};
const ROLE_ICON = {
  wolf: '<svg class="roleIcon" viewBox="0 0 120 120"><circle cx="88" cy="26" r="15" fill="#f2ead0"/><path d="M28 108 L40 52 L24 34 L48 44 L60 22 L72 44 L96 34 L80 52 L92 108 Z" fill="#5a5a6a"/><circle cx="48" cy="66" r="4.5" fill="#ff5544"/><circle cx="72" cy="66" r="4.5" fill="#ff5544"/><path d="M52 92 L57 104 L62 92 L67 104 L72 92" stroke="#fff" stroke-width="3" fill="none"/></svg>',
  seer: '<svg class="roleIcon" viewBox="0 0 120 120"><path d="M8 60 Q60 6 112 60 Q60 114 8 60 Z" fill="#e8e2f4"/><circle cx="60" cy="60" r="24" fill="#6a4ad9"/><circle cx="60" cy="60" r="11" fill="#160e33"/><circle cx="67" cy="52" r="4" fill="#fff"/></svg>',
  guard: '<svg class="roleIcon" viewBox="0 0 120 120"><path d="M60 8 L104 22 V58 Q104 96 60 112 Q16 96 16 58 V22 Z" fill="#3f8a66" stroke="#cfe8d8" stroke-width="4"/><path d="M60 22 V98 M30 36 H90" stroke="#cfe8d8" stroke-width="5"/></svg>',
  hunter: '<svg class="roleIcon" viewBox="0 0 120 120"><circle cx="60" cy="60" r="38" fill="none" stroke="#e8c87a" stroke-width="5"/><circle cx="60" cy="60" r="6" fill="#e8c87a"/><path d="M60 6 V34 M60 86 V114 M6 60 H34 M86 60 H114" stroke="#e8c87a" stroke-width="5"/></svg>',
  villager: '<svg class="roleIcon" viewBox="0 0 120 120"><path d="M14 58 L60 18 L106 58" stroke="#a8d0e8" stroke-width="8" fill="none"/><rect x="28" y="56" width="64" height="46" fill="#7a6248"/><rect x="52" y="74" width="17" height="28" fill="#33241a"/><rect x="36" y="66" width="12" height="12" fill="#ffd97a"/><rect x="74" y="66" width="12" height="12" fill="#ffd97a"/></svg>',
};

function shuffled(a) { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }
const roles = shuffled(['wolf', 'wolf', 'seer', 'guard', 'hunter', 'villager', 'villager', 'villager', 'villager']);
const people = [
  { name: 'あなた', age: 26, job: '旅人', personality: '', speech: '', pronoun: '私', color: 0x3a6ad9, hair: 0x1c1c22, isPlayer: true },
  ...CAST,
].map((p, i) => ({
  ...p, role: roles[i], alive: true, knowledge: [], witnesses: [],
  suspicion: 'まだ定まっていない', mesh: null, home: null, targetPos: null, waypoints: [],
  speed: 2.6, hidden: false, nightAction: null, attackCd: 0, animPhase: Math.random() * 6,
  lanternOn: false, energy: 100, sleeping: false, sneaking: false, alert: 0, noiseCd: 0, lightPlan: null,
  prevPos: null, moveSpeed: 0, wolfForm: false,
}));
const player = people[0];

const NIGHT_LENGTH = 55; // 実測調整: 家間隔約22.5・中心から家30〜35。忍び足では一晩1人程度が限界
const state = {
  day: 1, phase: 'card', history: [], playerSaid: '', votes: {},
  nightTimer: 0, guardTarget: null, seerDone: false,
  ammo: 2, over: false, discussionBusy: false,
  deathsTonight: [], playerHidden: false,
  lungeCd: 0, startedAt: 0, bellRung: false,
};

// ---------- Three.js ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.getElementById('game').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1322);
scene.fog = new THREE.FogExp2(0x141c30, 0.016);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 300);
const eyeLight = new THREE.PointLight(0xffbe5a, 0, 15, 1.7); scene.add(eyeLight);

const hemi = new THREE.HemisphereLight(0x8aa3cc, 0x1c2418, 0.9);
scene.add(hemi);
const moon = new THREE.DirectionalLight(0xcdd9ff, 1.15);
moon.position.set(-30, 45, -20);
moon.castShadow = true;
moon.shadow.camera.left = -55; moon.shadow.camera.right = 55;
moon.shadow.camera.top = 55; moon.shadow.camera.bottom = -55;
scene.add(moon);
const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(3, 24, 24), new THREE.MeshBasicMaterial({ color: 0xf2ead0 }));
moonMesh.position.set(-70, 55, -90); scene.add(moonMesh);

// 質感テクスチャ（手続き生成。単色プリミティブから質感のある見た目へ）
function canvasTex(draw, rx = 4, ry = 4) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  draw(cv.getContext('2d'), 256);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
const grassTex = canvasTex((c, S) => {
  c.fillStyle = '#2c3a2a'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i++) { c.fillStyle = `rgba(${40 + rnd(0, 50)},${70 + rnd(0, 60)},${35 + rnd(0, 35)},.55)`; c.fillRect(rnd(0, S), rnd(0, S), 2, rnd(3, 8)); }
  for (let i = 0; i < 260; i++) { c.fillStyle = 'rgba(90,80,55,.35)'; c.beginPath(); c.arc(rnd(0, S), rnd(0, S), rnd(2, 7), 0, 7); c.fill(); }
}, 26, 26);
const stoneTex = canvasTex((c, S) => {
  c.fillStyle = '#57504a'; c.fillRect(0, 0, S, S);
  const n = 5, cell = S / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const g = 78 + rnd(-14, 18);
    c.fillStyle = `rgb(${g + 8},${g},${g - 8})`;
    c.beginPath(); c.roundRect(x * cell + 3, y * cell + 3, cell - 6, cell - 6, 9); c.fill();
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x * cell + rnd(4, cell - 4), y * cell + rnd(4, cell - 4), 2, 2); }
  }
}, 7, 7);
const dirtTex = canvasTex((c, S) => {
  c.fillStyle = '#4c4438'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 2400; i++) { const g = 58 + rnd(0, 42); c.fillStyle = `rgba(${g + 14},${g},${g - 16},.6)`; c.fillRect(rnd(0, S), rnd(0, S), rnd(2, 6), rnd(2, 5)); }
}, 2, 12);
const plasterTex = canvasTex((c, S) => {
  c.fillStyle = '#cbb99e'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 3200; i++) { c.fillStyle = `rgba(${140 + rnd(0, 70)},${118 + rnd(0, 55)},${88 + rnd(0, 40)},.28)`; c.fillRect(rnd(0, S), rnd(0, S), rnd(2, 7), rnd(2, 5)); }
  c.fillStyle = 'rgba(74,54,38,.85)';
  c.fillRect(0, 0, S, 14); c.fillRect(0, S - 14, S, 14); c.fillRect(0, 0, 14, S); c.fillRect(S - 14, 0, 14, S);
  c.fillRect(S / 2 - 7, 0, 14, S);
}, 2, 1.4);
const woodTex = canvasTex((c, S) => {
  c.fillStyle = '#6d5138'; c.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 36) {
    c.fillStyle = `rgba(${92 + rnd(0, 26)},${66 + rnd(0, 18)},${42 + rnd(0, 12)},1)`; c.fillRect(x, 0, 34, S);
    for (let i = 0; i < 26; i++) { c.strokeStyle = 'rgba(52,36,22,.4)'; c.beginPath(); const gx = x + rnd(3, 31); c.moveTo(gx, 0); c.bezierCurveTo(gx + rnd(-4, 4), S * .33, gx + rnd(-4, 4), S * .66, gx, S); c.stroke(); }
    c.fillStyle = 'rgba(30,20,12,.8)'; c.fillRect(x + 34, 0, 2, S);
  }
}, 3, 1.6);
const roofTex = canvasTex((c, S) => {
  c.fillStyle = '#43302c'; c.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 30) for (let x = -20; x < S; x += 42) {
    const ox = x + ((y / 30) % 2) * 21;
    c.fillStyle = `rgb(${74 + rnd(0, 26)},${50 + rnd(0, 16)},${44 + rnd(0, 12)})`;
    c.beginPath(); c.roundRect(ox + 2, y + 2, 38, 27, 7); c.fill();
    c.fillStyle = 'rgba(0,0,0,.32)'; c.fillRect(ox + 2, y + 24, 38, 5);
  }
}, 4, 3);
const ground = new THREE.Mesh(new THREE.CircleGeometry(70, 48), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const plaza = new THREE.Mesh(new THREE.CircleGeometry(13, 36), new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 1 }));
plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.02; plaza.receiveShadow = true; scene.add(plaza);
// 家へ続く小道
people.forEach((p, i) => {
  const ang = (i / people.length) * Math.PI * 2 + 0.35;
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 24), new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 1 }));
  path.rotation.x = -Math.PI / 2; path.rotation.z = -ang;
  path.position.set(Math.sin(ang) * 19, 0.015, Math.cos(ang) * 19);
  path.receiveShadow = true; scene.add(path);
});

function box(w, h, d, color, x, y, z, ry = 0, tex = null) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial(tex ? { color, map: tex, roughness: 0.92 } : { color, roughness: 0.9 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
function roof(w, h, d, color, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h, 4), new THREE.MeshStandardMaterial({ color, map: roofTex, roughness: 0.95 }));
  m.position.set(x, y, z); m.rotation.y = ry + Math.PI / 4; m.castShadow = true; scene.add(m); return m;
}
const streetLamps = [];
function lamp(x, z) {
  box(0.14, 3.4, 0.14, 0x2a2a30, x, 1.7, z);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffd97a }));
  bulb.position.set(x, 3.55, z); scene.add(bulb);
  const l = new THREE.PointLight(0xffc46b, 14, 17, 1.8); l.position.set(x, 3.6, z); scene.add(l);
  streetLamps.push({ bulb, light: l });
}
function setStreetLamps(on) {
  for (const { bulb, light } of streetLamps) {
    light.intensity = on ? 14 : 0;
    bulb.material.color.set(on ? 0xffd97a : 0x2c2c30);
  }
}

// 公民館（中央）
const hallPos = new THREE.Vector3(0, 0, -16);
box(14, 5.5, 9, 0xb59a78, hallPos.x, 2.75, hallPos.z, 0, woodTex);
roof(15, 3.6, 10, 0x4a3230, hallPos.x, 7.3, hallPos.z);
box(2.2, 3.4, 0.3, 0x3a2a1c, hallPos.x, 1.7, hallPos.z + 4.6);
for (const dx of [-4.5, 4.5]) {
  const win = box(2.4, 1.8, 0.15, 0xffd97a, hallPos.x + dx, 3.1, hallPos.z + 4.55);
  win.material = new THREE.MeshBasicMaterial({ color: 0xffca6b });
}
lamp(-8, -9); lamp(8, -9); lamp(-8, 6); lamp(8, 6); lamp(-11, 11); lamp(11, 11);

// 緊急の鐘（中央広場）。鳴らすと全員が起きて集まる
const bellPos = new THREE.Vector3(0, 0, 1);
box(0.28, 4.6, 0.28, 0x4a3626, bellPos.x - 1.1, 2.3, bellPos.z);
box(0.28, 4.6, 0.28, 0x4a3626, bellPos.x + 1.1, 2.3, bellPos.z);
box(3.0, 0.3, 0.4, 0x4a3626, bellPos.x, 4.6, bellPos.z);
roof(3.6, 1.2, 1.6, 0x3e2f2c, bellPos.x, 5.4, bellPos.z);
const bellMesh = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.25, 18), new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.35, metalness: 0.65 }));
bellMesh.position.set(bellPos.x, 3.7, bellPos.z); bellMesh.castShadow = true; scene.add(bellMesh);
const bellLight = new THREE.PointLight(0xffd97a, 0, 20, 1.8); bellLight.position.set(bellPos.x, 4, bellPos.z); scene.add(bellLight);

// 家々（住民ごと）
const houseColors = [0x8a7057, 0x77624e, 0x93765c, 0x6d5a48, 0x857055, 0x7d6852, 0x8f7460, 0x715f4c, 0x7a6650];
people.forEach((p, i) => {
  const ang = (i / people.length) * Math.PI * 2 + 0.35;
  const r = 30 + (i % 2) * 5;
  const x = Math.sin(ang) * r, z = Math.cos(ang) * r;
  p.home = new THREE.Vector3(x, 0, z);
  const ry = Math.atan2(-x, -z);
  box(5.4, 3.6, 4.6, houseColors[i], x, 1.8, z, ry, plasterTex);
  roof(6.2, 2.6, 5.4, 0x3e2f2c, x, 4.9, z, ry);
  const door = box(1.1, 2.2, 0.18, 0x33241a, x - Math.sin(ang) * 2.45, 1.1, z - Math.cos(ang) * 2.45, ry);
  door.castShadow = false;
  const win = box(1.1, 1.0, 0.12, 0xffd97a, x - Math.sin(ang) * 2.4 + Math.cos(ang) * 1.5, 2.1, z - Math.cos(ang) * 2.4 - Math.sin(ang) * 1.5, ry);
  win.material = new THREE.MeshBasicMaterial({ color: 0xffca6b });
  p.windowMesh = win;
  lamp(x - Math.sin(ang) * 4.2, z - Math.cos(ang) * 4.2);
});

// 木
for (let i = 0; i < 90; i++) {
  const ang = Math.random() * Math.PI * 2, r = 44 + Math.random() * 26;
  const x = Math.sin(ang) * r, z = Math.cos(ang) * r;
  box(0.35, 2.4, 0.35, 0x3a2c20, x, 1.2, z);
  const c = new THREE.Mesh(new THREE.ConeGeometry(1.7 + Math.random(), 4.6, 8), new THREE.MeshStandardMaterial({ color: 0x1e3324, roughness: 1 }));
  c.position.set(x, 4.4, z); c.castShadow = true; scene.add(c);
}

// ---------- キャラクター（手足つき） ----------
function nameSprite(text, color = '#fff') {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
  ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillStyle = color;
  ctx.fillText(text, 128, 42);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false }));
  sp.scale.set(2.2, 0.55, 1); return sp;
}
const SKIN = 0xf0c8a0;
function limb(r, len, color) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 5, 10), new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  m.castShadow = true; return m;
}
function makePerson(p) {
  const g = new THREE.Group();
  const dark = new THREE.Color(p.color).multiplyScalar(0.55).getHex();
  // 胴
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.44, 0.92, 14), new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.8 }));
  torso.position.y = 1.38; torso.castShadow = true; g.add(torso);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0x33241a, roughness: 0.9 }));
  belt.position.y = 0.96; g.add(belt);
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.8 }));
  shoulders.scale.set(1.25, 0.62, 0.85); shoulders.position.y = 1.8; shoulders.castShadow = true; g.add(shoulders);
  // 頭
  const headG = new THREE.Group(); headG.position.y = 2.12; g.add(headG);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 18, 18), new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.7 }));
  head.castShadow = true; headG.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.355, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), new THREE.MeshStandardMaterial({ color: p.hair, roughness: 1 }));
  hair.position.y = 0.045; headG.add(hair);
  for (const dx of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), new THREE.MeshBasicMaterial({ color: 0x14100c }));
    eye.position.set(dx, 0.02, 0.31); headG.add(eye);
  }
  // 腕（肩ピボット）
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(side * 0.5, 1.78, 0); g.add(sh);
    const upper = limb(0.13, 0.42, p.color); upper.position.y = -0.3; sh.add(upper);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.7 }));
    hand.position.y = -0.66; hand.castShadow = true; sh.add(hand);
    sh.rotation.z = side * 0.12;
    arms.push(sh);
  }
  // 脚（股関節ピボット）
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.2, 0.94, 0); g.add(hip);
    const leg = limb(0.155, 0.48, dark); leg.position.y = -0.36; hip.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.36), new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.9 }));
    shoe.position.set(0, -0.82, 0.07); shoe.castShadow = true; hip.add(shoe);
    legs.push(hip);
  }
  // 役職の小物（紙ではなく、体に付いた装備）
  if (p.role === 'hunter') {
    const rifle = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 8), new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.5 }));
    rifle.add(barrel);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.5, 0.14), new THREE.MeshStandardMaterial({ color: 0x5a3d24, roughness: 0.9 }));
    stock.position.y = -0.55; rifle.add(stock);
    rifle.position.set(0.22, 1.55, -0.34); rifle.rotation.z = 0.5;
    g.add(rifle);
  }
  if (p.role === 'guard') {
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 18), new THREE.MeshStandardMaterial({ color: 0x3f8a66, roughness: 0.6 }));
    shield.rotation.z = Math.PI / 2; shield.position.set(-0.62, -0.42, 0.05);
    arms[0].add(shield);
  }
  if (p.role === 'seer') {
    const pendant = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), new THREE.MeshBasicMaterial({ color: 0x9a7aff }));
    pendant.position.set(0, 1.68, 0.36); g.add(pendant);
  }
  // ランタン（左手。夜、明かりの範囲だけが見える）
  const lantern = new THREE.Group();
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.34, 8, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.6, side: THREE.DoubleSide }));
  lantern.add(cage);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffd97a }));
  lantern.add(flame);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 8), new THREE.MeshStandardMaterial({ color: 0x2c2c34, roughness: 0.7 }));
  cap.position.y = 0.24; lantern.add(cap);
  const lanternLight = new THREE.PointLight(0xffbe5a, 0, 15, 1.7);
  lanternLight.position.y = 0.1; lantern.add(lanternLight);
  lantern.position.set(0, -0.78, 0.16);
  lantern.visible = false;
  arms[0].add(lantern);
  // 人狼変身
  const wolfParts = new THREE.Group();
  for (const dx of [-0.22, 0.22]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.46, 6), new THREE.MeshStandardMaterial({ color: 0x3a3a44 }));
    ear.position.set(dx, 0.42, 0); headG.add(ear); ear.visible = false; wolfParts.userData['ear' + dx] = ear;
  }
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.58, 8), new THREE.MeshStandardMaterial({ color: 0x4a4a55 }));
  snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.08, 0.44); snout.visible = false; headG.add(snout);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95, 8), new THREE.MeshStandardMaterial({ color: 0x3a3a44 }));
  tail.rotation.x = -2.2; tail.position.set(0, 1.05, -0.5); tail.visible = false; g.add(tail);
  const claws = [];
  for (const arm of arms) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), new THREE.MeshStandardMaterial({ color: 0xd8d8e0 }));
    claw.rotation.x = Math.PI; claw.position.set(0, -0.85, 0.05); claw.visible = false; arm.add(claw); claws.push(claw);
  }
  wolfParts.userData = { ...wolfParts.userData, snout, tail, claws };
  g.add(wolfParts);
  // 名札（プレイヤー本人には付けない）
  let label = null;
  if (!p.isPlayer) {
    label = nameSprite(p.name);
    label.position.y = 2.85; g.add(label);
  }
  g.userData = { torso, headG, arms, legs, wolfParts, label, shoulders, lantern, flame, lanternLight };
  scene.add(g);
  p.mesh = g;
  p.prevPos = g.position.clone();
  return g;
}
people.forEach(makePerson);
player.mesh.position.set(0, 0, 8);
people.slice(1).forEach((p, i) => {
  const ang = (i / 8) * Math.PI * 2;
  p.mesh.position.set(Math.sin(ang) * 6.5, 0, -6 + Math.cos(ang) * 3.5);
});
people.forEach((p) => { p.prevPos.copy(p.mesh.position); });

function setWolfForm(p, on) {
  p.wolfForm = on;
  const w = p.mesh.userData.wolfParts.userData;
  Object.values(w).forEach((v) => {
    if (Array.isArray(v)) v.forEach((m) => { m.visible = on; });
    else if (v && v.isMesh) v.visible = on;
  });
  p.mesh.userData.torso.rotation.x = on ? 0.16 : 0;
}

// ---------- 明かり・視界・足音 ----------
function sightRadius(p) {
  if (state.phase !== 'night') return 99;
  if (p.role === 'wolf' && p.wolfForm) return 30; // 狼の姿だけ夜視
  return p.lanternOn ? 13 : 4;
}
function setLantern(p, on, witnessed = true) {
  if (p.lanternOn === on) return;
  const wasOn = p.lanternOn;
  p.lanternOn = on;
  const u = p.mesh.userData;
  u.lantern.visible = state.phase === 'night' && p.alive;
  u.flame.material.color.set(on ? 0xffd97a : 0x333338);
  u.lanternLight.intensity = on ? 11 : 0;
  if (witnessed && wasOn && !on && state.phase === 'night') {
    // 明かりを消した瞬間を見ていた者は、それを覚えている
    for (const w of people) {
      if (!w.alive || w === p || w.isPlayer || w.hidden) continue;
      const d = w.mesh.position.distanceTo(p.mesh.position);
      if (d < sightRadius(w)) {
        const who = p.isPlayer ? '旅人（あなた）' : p.name;
        const text = `${state.day}日目の夜、${who}が明かりを消して闇に紛れるのを見た`;
        if (!w.witnesses.includes(text)) w.witnesses.push(text);
      }
    }
    if (p.isPlayer) say('明かり', '明かりを消した。自分の位置は知られにくいが、何も見えない。誰かに見られたかもしれない。');
  }
  if (p.isPlayer && on) say('明かり', '明かりをつけた。周りが見える代わりに、自分の位置も分かる。');
}
function noiseRadiusOf(p) {
  if (p.moveSpeed < 0.3) return 0;
  if (p.sneaking) return 2.2;
  if (p.moveSpeed > 6.2) return 17; // ダッシュの足音
  return 7.5;
}
// 足音・気配に気づく判定。人狼が雑に動くとバレる
function noiseUpdate(dt) {
  for (const p of people) {
    p.noiseCd = Math.max(0, p.noiseCd - dt);
    p.alert = Math.max(0, p.alert - dt);
  }
  for (const src of people) {
    if (!src.alive || src.hidden) continue;
    const nr = noiseRadiusOf(src);
    if (!nr) continue;
    for (const w of people) {
      if (!w.alive || w === src || w.hidden) continue;
      const d = w.mesh.position.distanceTo(src.mesh.position);
      if (d > nr) continue;
      const loud = src.moveSpeed > 6.2;
      if (w.isPlayer && src.role === 'wolf' && w.noiseCd <= 0) {
        w.noiseCd = 5;
        say('足音', loud ? 'ダッシュする足音が近づいてくる！ 何かが来る。' : '近くで足音がした。明かりの外に何かいる。');
      }
      if (!state.bellRung && !w.isPlayer && src.role === 'wolf' && w.role !== 'wolf') {
        // 村人AI: 足音に気づいて逃げ出し、見たことを覚える
        if (w.alert <= 0) {
          const who = src.isPlayer ? '旅人（あなた）' : src.name;
          const text = `${state.day}日目の夜、${src.wolfForm ? '狼の姿の' : '人間の姿の'}${who}が${loud ? '走って近づいてくる足音' : '近づいてくる気配'}に気づいて逃げた`;
          if (!w.witnesses.includes(text)) w.witnesses.push(text);
        }
        w.alert = 6;
        if (w.nightAction !== 'flee' && w.nightAction !== 'bell-run') {
          w.waypoints = [];
          const toBell = w.mesh.position.distanceTo(bellPos);
          const toHome = w.mesh.position.distanceTo(w.home);
          if (!state.bellRung && (toBell < toHome || Math.random() < 0.55)) {
            // 逃げながら緊急の鐘へ走る
            w.nightAction = 'bell-run';
            w.targetPos = bellPos.clone();
          } else {
            w.nightAction = 'flee';
            const away = w.mesh.position.clone().sub(src.mesh.position).setY(0).normalize().multiplyScalar(16).add(w.mesh.position);
            away.x = Math.max(-50, Math.min(50, away.x)); away.z = Math.max(-50, Math.min(50, away.z));
            w.targetPos = away;
            setTimeout(() => { if (w.alive && state.phase === 'night' && w.nightAction === 'flee') { w.nightAction = 'home'; w.targetPos = frontOfHome(w, 0.9); } }, 6000);
          }
        }
      }
    }
  }
}

// 歩行・待機アニメーション
function animatePerson(p, dt, t) {
  if (!p.alive) return;
  const pos = p.mesh.position;
  const dist = Math.hypot(pos.x - p.prevPos.x, pos.z - p.prevPos.z);
  p.moveSpeed = dt > 0 ? dist / dt : 0;
  p.prevPos.copy(pos);
  const u = p.mesh.userData;
  if (p.moveSpeed > 0.25) {
    p.animPhase += dt * (4 + p.moveSpeed * 1.7);
    const swing = Math.min(0.85, 0.28 + p.moveSpeed * 0.09);
    const s = Math.sin(p.animPhase) * swing;
    u.legs[0].rotation.x = s; u.legs[1].rotation.x = -s;
    const wolfRun = state.phase === 'night' && p.role === 'wolf';
    u.arms[0].rotation.x = wolfRun ? -1.0 + s * 0.5 : -s * 0.8;
    u.arms[1].rotation.x = wolfRun ? -1.0 - s * 0.5 : s * 0.8;
    p.mesh.position.y = Math.abs(Math.cos(p.animPhase)) * 0.07;
    u.headG.rotation.x = wolfRun ? 0.22 : 0.04;
  } else {
    const breathe = Math.sin(t * 1.7 + p.animPhase) * 0.035;
    u.legs[0].rotation.x *= 0.85; u.legs[1].rotation.x *= 0.85;
    u.arms[0].rotation.x = breathe; u.arms[1].rotation.x = -breathe;
    u.shoulders.position.y = 1.8 + breathe * 0.5;
    p.mesh.position.y *= 0.8;
    u.headG.rotation.y = Math.sin(t * 0.45 + p.animPhase * 2) * 0.22;
  }
}

// ---------- UI ----------
const $ = (id) => document.getElementById(id);
function setPhase(t) { $('phase').textContent = t; }
function say(speaker, line) { $('speaker').textContent = speaker; $('line').textContent = line; }
function log(who, text) {
  const d = document.createElement('div');
  d.innerHTML = '<span class="who"></span> ';
  d.querySelector('.who').textContent = who;
  d.appendChild(document.createTextNode(text));
  $('log').appendChild(d); $('log').scrollTop = $('log').scrollHeight;
}
function hud() {
  const alive = people.filter((p) => p.alive).length;
  const extra = player.role === 'hunter' ? `弾 ${state.ammo}` : state.phase === 'night' && player.role === 'wolf' ? '襲撃は連続可（目撃注意）' : '';
  const nightExtra = state.phase === 'night'
    ? `<span class="chip">体力 <b>${Math.round(player.energy)}</b></span><span class="chip">明かり ${player.lanternOn ? '点灯' : '消灯'}${player.sneaking ? '・忍び足' : ''}</span>` : '';
  $('hud').innerHTML =
    `<span class="chip"><b>${state.day}日目</b></span>` +
    `<span class="chip">生存 ${alive}人</span>` +
    `<span class="chip">役職 <b>${ROLE_JP[player.role]}</b></span>` +
    (extra ? `<span class="chip">${extra}</span>` : '') + nightExtra;
}
function controls(html) { $('controls').innerHTML = html; }
function button(label, fn, disabled = false) {
  const b = document.createElement('button'); b.textContent = label; b.disabled = disabled;
  b.onclick = fn; $('controls').appendChild(b); return b;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let thinkingTimer = null;
function showThinking(on) {
  $('thinking').style.display = on ? 'block' : 'none';
  if (on) {
    const t0 = Date.now();
    $('thinkingSub').textContent = 'AI住民が推理中（議論1ラウンドにつき1回だけ呼び出す）';
    thinkingTimer = setInterval(() => {
      $('thinkingText').textContent = `住民たちが考えている（${Math.floor((Date.now() - t0) / 1000)}秒）`;
    }, 500);
  } else {
    clearInterval(thinkingTimer);
    $('thinkingText').textContent = '住民たちが考えている';
  }
}

// ---------- 役職カード提示 ----------
function showRoleCard() {
  state.phase = 'card';
  setPhase('役職カード');
  const partner = player.role === 'wolf' ? people.find((p) => p.role === 'wolf' && !p.isPlayer) : null;
  const front = $('cardFront');
  front.style.background = ROLE_BG[player.role];
  front.innerHTML =
    ROLE_ICON[player.role] +
    `<div class="roleName">${ROLE_JP[player.role]}</div>` +
    `<div class="roleAbility">${ROLE_DESC[player.role]}</div>` +
    (partner ? `<div class="rolePartner">相方の人狼: ${partner.name}</div>` : '') +
    `<div class="roleWin">${ROLE_WIN[player.role]}</div>`;
  $('cardOverlay').style.display = 'flex';
  $('dialogue').style.visibility = 'hidden';
  $('hud').style.visibility = 'hidden';
  $('log').style.visibility = 'hidden';
  hud();
  let flipped = false;
  $('cardBtn').textContent = 'カードをめくる';
  $('cardBtn').onclick = () => {
    if (!flipped) {
      flipped = true;
      $('deck').classList.add('riffle');
      setTimeout(() => { $('flipCard').classList.add('flipped'); }, 620);
      setTimeout(() => { $('deck').classList.remove('riffle'); }, 1150);
      $('cardBtn').textContent = '村へ入る';
      say('役職カード', `あなたの役職は「${ROLE_JP[player.role]}」。`);
    } else {
      $('cardOverlay').style.display = 'none';
      $('dialogue').style.visibility = 'visible';
      $('hud').style.visibility = 'visible';
      $('log').style.visibility = 'visible';
      intro();
    }
  };
}

// ---------- 移動・カメラ ----------
const keys = {};
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (k === 'e') onAction();
  if (k === 'f') onRoleAction();
  if (k === 'l' && state.phase === 'night' && player.alive && !state.playerHidden) { setLantern(player, !player.lanternOn); hud(); }
  if (k === 'r' && state.phase === 'night' && player.alive && player.role === 'wolf' && !state.playerHidden) {
    setWolfForm(player, !player.wolfForm);
    if (player.wolfForm) { setLantern(player, false, false); say('変身', '狼の姿になった。暗闇が見え、襲撃できる。明かりは消えた。Rキーで人間に戻る。'); }
    else { setLantern(player, true, false); say('変身', '人間の姿に戻った。明かりを持ち、村人に紛れられる。襲撃はできない。'); }
    hud();
  }
  if (k === 'c' && state.phase === 'night' && player.alive) {
    player.sneaking = !player.sneaking;
    say('忍び足', player.sneaking ? '忍び足になった。遅いが、足音はほぼしない。' : '忍び足をやめた。');
    hud();
  }
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
let camYaw = 0, camPitch = 0, camDist = 10.5, dragging = false, lastX = 0, lastY = 0; // 一人称: ドラッグで見回す
renderer.domElement.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  camYaw -= (e.clientX - lastX) * 0.005;
  camPitch = Math.max(-0.85, Math.min(0.85, camPitch + (e.clientY - lastY) * 0.004));
  lastX = e.clientX; lastY = e.clientY;
});
addEventListener('wheel', (e) => {
  camDist = Math.max(5.5, Math.min(17, camDist + Math.sign(e.deltaY) * 1.1));
}, { passive: true });
let stamina = 1;
function collide(pos) {
  // 家（円）と公民館（矩形）に入れない
  for (const p of people) {
    const dx = pos.x - p.home.x, dz = pos.z - p.home.z;
    const d = Math.hypot(dx, dz);
    if (d < 3.7 && d > 0.001) { pos.x = p.home.x + (dx / d) * 3.7; pos.z = p.home.z + (dz / d) * 3.7; }
  }
  if (Math.abs(pos.x - hallPos.x) < 7.6 && Math.abs(pos.z - hallPos.z) < 5.2) {
    const pushZ = (hallPos.z + 5.2) - pos.z, pushX = 7.6 - Math.abs(pos.x - hallPos.x);
    if (pushZ < pushX) pos.z = hallPos.z + 5.2;
    else pos.x = hallPos.x + Math.sign(pos.x - hallPos.x || 1) * 7.6;
  }
  const d = Math.hypot(pos.x, pos.z);
  if (d > 58) { pos.x *= 58 / d; pos.z *= 58 / d; }
}
function movePlayer(dt) {
  if (!player.alive || state.over || state.phase === 'card' || state.playerHidden) {
    $('stamina').style.width = `${stamina * 100}%`;
    return;
  }
  const f = (keys['w'] ? 1 : 0) - (keys['s'] ? 1 : 0);
  const r = (keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0);
  const dash = keys['shift'] && !player.sneaking && stamina > 0.02 && (f || r);
  const staminaCap = 0.35 + 0.65 * (player.energy / 100); // 睡眠不足だと息が続かない
  stamina = Math.max(0, Math.min(staminaCap, stamina + (dash ? -dt * 0.3 : dt * 0.22)));
  $('stamina').style.width = `${stamina * 100}%`;
  if (!f && !r) return;
  const wolfBoost = state.phase === 'night' && player.role === 'wolf' && player.wolfForm ? 1.35 : 1;
  const speed = (player.sneaking ? 1.9 : dash ? 8.8 : 4.7) * (player.sneaking ? 1 : wolfBoost) * (0.82 + 0.18 * (player.energy / 100));
  const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
  const vx = (-sin * f + cos * r), vz = (-cos * f - sin * r);
  const len = Math.hypot(vx, vz) || 1;
  player.mesh.position.x += (vx / len) * speed * dt;
  player.mesh.position.z += (vz / len) * speed * dt;
  collide(player.mesh.position);
  const targetRot = Math.atan2(vx, vz);
  let diff = targetRot - player.mesh.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  player.mesh.rotation.y += diff * Math.min(1, dt * 14);
}
function moveNpc(p, dt) {
  if (!p.alive || p.hidden) return;
  if (!p.targetPos && p.waypoints.length) p.targetPos = p.waypoints.shift();
  if (!p.targetPos) return;
  const to = p.targetPos.clone().sub(p.mesh.position); to.y = 0;
  const dist = to.length();
  if (dist < 0.45) { p.targetPos = null; return; }
  to.normalize();
  const sp = p.sneaking ? 1.6 : (p.nightAction === 'flee' || p.nightAction === 'bell-run') ? 4.6 : p.speed * (state.phase === 'night' && p.role === 'wolf' && p.wolfForm ? 1.9 : 1) * (0.82 + 0.18 * (p.energy / 100));
  p.mesh.position.addScaledVector(to, sp * dt);
  const targetRot = Math.atan2(to.x, to.z);
  let diff = targetRot - p.mesh.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  p.mesh.rotation.y += diff * Math.min(1, dt * 10);
}
function gatherAtHall() {
  people.filter((p) => p.alive && !p.isPlayer).forEach((p, i) => {
    p.hidden = false; p.mesh.visible = true; p.waypoints = [];
    const ang = (i / 8) * Math.PI * 2;
    p.targetPos = new THREE.Vector3(Math.sin(ang) * 6.5, 0, -5.2 + Math.cos(ang) * 3.2);
  });
}
function frontOfHome(p, scale = 0.84) {
  return p.home.clone().multiplyScalar(scale);
}

// ---------- ゲーム進行 ----------
function checkWin() {
  const wolves = people.filter((p) => p.alive && p.role === 'wolf').length;
  const others = people.filter((p) => p.alive && p.role !== 'wolf').length;
  if (wolves === 0) return 'village';
  if (wolves >= others) return 'wolf';
  return null;
}
function endGame(winner) {
  if (state.over) return;
  state.over = true; state.phase = 'end';
  showThinking(false);
  $('nightTimer').style.display = 'none';
  setPhase(winner === 'village' ? '村の勝利' : '人狼の勝利');
  const reveal = people.map((p) => `${p.name}=${ROLE_JP[p.role]}${p.alive ? '' : '（死亡）'}`).join(' / ');
  say('――', winner === 'village' ? '人狼はすべて倒れた。村に朝が戻った。' : '人狼の数が村人を上回った。村は闇に沈んだ。');
  log('役職公開', reveal);
  controls('');
  button('もう一度遊ぶ', () => location.reload());
}
function kill(p, cause) {
  if (!p.alive) return;
  p.alive = false; p.hidden = false; p.mesh.visible = true;
  p.mesh.rotation.x = Math.PI / 2; p.mesh.position.y = 0.45;
  if (p.mesh.userData.label) p.mesh.userData.label.visible = false;
  setWolfForm(p, false);
  state.history.push(`${state.day}日目: ${p.name}が${cause}。`);
  if (state.phase === 'night') state.deathsTonight.push(p);
  log('訃報', `${p.name}が${cause}。`);
  hud();
}
// 目撃: 近くにいた住民が私的情報として覚え、翌日の議論で使う
function recordWitnesses(attacker, victim, what) {
  for (const w of people) {
    if (!w.alive || w === attacker || w === victim || w.isPlayer) continue;
    const d = w.mesh.position.distanceTo(victim.mesh.position);
    const radius = w.hidden ? 7 : sightRadius(w);
    if (d < radius && Math.random() < 1.15 - d / radius) {
      const form = attacker.role === 'wolf' ? (attacker.wolfForm ? '狼の姿の' : '人間の姿の') : '';
      const text = `${state.day}日目の夜、${victim.name}の近くで${form}${attacker.isPlayer ? '旅人（あなた）' : attacker.name}らしい影が${what}のを見た`;
      if (!w.witnesses.includes(text)) w.witnesses.push(text);
    }
  }
  // 悲鳴は村中に響く（場所の手がかりだけ公開情報になる）
  const dir = Math.abs(victim.mesh.position.x) > Math.abs(victim.mesh.position.z)
    ? (victim.mesh.position.x > 0 ? '東' : '西') : (victim.mesh.position.z > 0 ? '南' : '北');
  state.history.push(`${state.day}日目の夜、村の${dir}の方で悲鳴が上がった。`);
  log('悲鳴', `村の${dir}の方で悲鳴が上がった！`);
}
function guardProtects(victim) {
  const guard = people.find((p) => p.alive && p.role === 'guard');
  if (!guard || state.guardTarget !== victim) return false;
  const anchor = victim.hidden ? victim.home : victim.mesh.position;
  return guard.mesh.position.distanceTo(anchor) < 11;
}

// ---------- 昼: 議論・投票 ----------
async function discussionRound() {
  state.phase = 'discussion'; setPhase(`${state.day}日目・昼の議論`);
  gatherAtHall(); hud();
  say('公民館', '住民が公民館前に集まってきた。議論を始める。');
  controls('');
  const input = document.createElement('input');
  input.id = 'say'; input.placeholder = 'あなたの発言（空欄でも進められる）';
  $('controls').appendChild(input);
  button('発言して議論を聞く', async () => {
    if (state.discussionBusy) return;
    state.discussionBusy = true;
    state.playerSaid = input.value.trim();
    if (state.playerSaid) { log('あなた', state.playerSaid); state.history.push(`あなた: ${state.playerSaid}`); }
    controls(''); say('公民館', '住民たちが考え込んでいる……');
    showThinking(true);
    let statements;
    try {
      statements = await generateDiscussion({ ...state, people, playerName: 'あなた' });
    } catch (e) {
      statements = fallbackDiscussion({ ...state, people });
      log('システム', '通信に失敗したため、住民の反応は簡易版になった。');
    }
    showThinking(false);
    state.votes = {};
    for (const s of statements) {
      const p = people.find((q) => q.name === s.name && q.alive);
      if (!p) continue;
      say(p.name, s.text); log(p.name, s.text);
      state.history.push(`${p.name}: ${s.text}`);
      if (s.vote) state.votes[p.name] = s.vote;
      p.suspicion = s.vote ? `${s.vote}を疑っている` : p.suspicion;
      await sleep(2600);
    }
    state.discussionBusy = false;
    votePhase();
  });
}

function votePhase() {
  state.phase = 'vote'; setPhase(`${state.day}日目・投票`);
  say('公民館', '投票の時間だ。処刑する相手を選べ。');
  controls('');
  for (const p of people.filter((q) => q.alive && !q.isPlayer)) {
    button(p.name, () => resolveVote(p.name));
  }
  button('棄権する', () => resolveVote(null));
}
function resolveVote(playerVote) {
  const tally = {};
  for (const [voter, target] of Object.entries(state.votes)) {
    if (people.find((p) => p.name === voter)?.alive) tally[target] = (tally[target] || 0) + 1;
  }
  if (playerVote) tally[playerVote] = (tally[playerVote] || 0) + 1;
  const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  log('投票結果', sorted.map(([n, c]) => `${n}:${c}票`).join(' / ') || '票なし');
  state.history.push(`${state.day}日目の投票: ${sorted.map(([n, c]) => `${n}に${c}票`).join('、') || '票なし'}`);
  controls('');
  if (!sorted.length || (sorted[1] && sorted[0][1] === sorted[1][1])) {
    say('公民館', '票が割れた。今日は処刑なしだ。');
    state.history.push(`${state.day}日目: 投票は同数で処刑なし。`);
    button('夜へ', startNight);
    return;
  }
  const victim = people.find((p) => p.name === sorted[0][0]);
  say('公民館', `${victim.name}が処刑された。`);
  kill(victim, '処刑された');
  hud();
  const w = checkWin();
  if (w) { button('結果へ', () => endGame(w)); return; }
  button('夜へ', startNight);
}

// ---------- 夜: 自由行動 ----------
function assignNightBehavior(p) {
  p.waypoints = []; p.targetPos = null; p.hidden = false; p.mesh.visible = true;
  p.sleeping = false; p.sneaking = false;
  // 全員ランタンを持って家へ帰る。途中で消すかどうかは性格・役職で選ぶ
  setLantern(p, true, false);
  const brave = ['ジン', 'ゲンゾウ', 'タクミ'].includes(p.name);
  p.lightPlan = p.role === 'wolf' ? 'wolf' : p.role === 'seer' ? 'seer' : brave && Math.random() < 0.5 ? 'brave' : 'keep';
  if (p.role === 'wolf') { p.nightAction = 'hunt'; p.huntTarget = null; return; }
  if (p.role === 'guard') {
    const cand = people.filter((q) => q.alive && q !== p);
    state.guardTarget = cand[Math.floor(Math.random() * cand.length)];
    p.nightAction = 'guard';
    p.targetPos = frontOfHome(state.guardTarget, 0.8);
    return;
  }
  if (p.role === 'seer') {
    // 占い道具は自宅にある。帰宅して籠るまで占えない（結果は籠った時点で確定）
    const cand = people.filter((q) => q.alive && q !== p && !p.knowledge.some((k) => k.startsWith(q.name)));
    p.seerTarget = cand[Math.floor(Math.random() * cand.length)] || null;
    p.seerDoneNight = false;
    p.nightAction = 'seer-home';
    p.targetPos = frontOfHome(p, 0.9);
    return;
  }
  if (p.role === 'hunter') {
    p.nightAction = 'patrol';
    p.waypoints = [new THREE.Vector3(10, 0, 4), new THREE.Vector3(-10, 0, 4), new THREE.Vector3(0, 0, 12), new THREE.Vector3(0, 0, -4)];
    return;
  }
  // 村人: 籠る／見回り／他家訪問 をランダムに
  const r = Math.random();
  if (r < 0.45) {
    p.nightAction = 'home';
    p.targetPos = frontOfHome(p, 0.9);
  } else if (r < 0.75) {
    p.nightAction = 'patrol';
    const a = Math.random() * Math.PI * 2;
    p.waypoints = [
      new THREE.Vector3(Math.sin(a) * 16, 0, Math.cos(a) * 16),
      new THREE.Vector3(Math.sin(a + 2.2) * 16, 0, Math.cos(a + 2.2) * 16),
      frontOfHome(p, 0.88),
    ];
  } else {
    p.nightAction = 'visit';
    const others = people.filter((q) => q.alive && q !== p && !q.isPlayer);
    const t = others[Math.floor(Math.random() * others.length)];
    p.waypoints = [frontOfHome(t, 0.84), frontOfHome(p, 0.88)];
  }
}

// 緊急の鐘: 全員が起きて中央へ集まる。人狼はその夜もう襲撃を続けにくい
function ringBell(ringer) {
  if (state.phase !== 'night' || state.bellRung || state.over) return false;
  state.bellRung = true;
  bellLight.intensity = 26;
  const who = ringer.isPlayer ? 'あなた' : ringer.name;
  say('緊急の鐘', `${who}が鐘を鳴らした！ 村中に響き渡り、全員が起きて中央へ集まってくる。`);
  log('緊急の鐘', `${who}が鐘を鳴らした。全員が中央へ集まった。`);
  state.history.push(`${state.day}日目の夜、${who}が緊急の鐘を鳴らし、全員が中央に集まった。`);
  people.forEach((p, i) => {
    if (!p.alive) return;
    p.sleeping = false; p.sneaking = false; p.hidden = false; p.mesh.visible = true;
    if (p.isPlayer) { state.playerHidden = false; controls(''); }
    setLantern(p, true, false);
    if (p.role === 'wolf') {
      // 全員の目がある場所では襲えない。闇へ退く
      p.huntTarget = null; p.attackCd = Math.max(p.attackCd, 999);
      p.waypoints = [];
      p.targetPos = p.isPlayer ? null : new THREE.Vector3((Math.random() - 0.5) * 44, 0, 26);
      p.nightAction = 'retreat';
    } else if (!p.isPlayer) {
      const ang = (i / people.length) * Math.PI * 2;
      p.waypoints = [];
      p.targetPos = new THREE.Vector3(bellPos.x + Math.sin(ang) * 4.6, 0, bellPos.z + Math.cos(ang) * 4.6);
      p.nightAction = 'bell-gather';
      // 集まった全員が、その場にいた者の目撃者になる
      const nearBell = people.filter((q) => q.alive && q !== p && q.mesh.position.distanceTo(bellPos) < 16);
      for (const q of nearBell) {
        const text = `${state.day}日目の夜、鐘が鳴って集まった時、${q.isPlayer ? '旅人（あなた）' : q.name}が中央の近くにいた`;
        if (!p.witnesses.includes(text)) p.witnesses.push(text);
      }
    }
  });
  hud();
  return true;
}
function startNight() {
  state.phase = 'night'; state.nightTimer = NIGHT_LENGTH; state.seerDone = false;
  state.deathsTonight = []; state.playerHidden = false; state.bellRung = false; bellLight.intensity = 0;
  state.guardTarget = null;
  setPhase(`${state.day}日目・夜`);
  $('nightTimer').style.display = 'block';
  scene.fog.density = 0.04; moon.intensity = 0.16; hemi.intensity = 0.14;
  scene.background.set(0x03050c);
  setStreetLamps(false); // 村の明かりは一斉に消える
  people.forEach((p) => { if (p.windowMesh) p.windowMesh.material.color.set(0x1a1a20); });
  setLantern(player, true, false); player.sneaking = false;
  people.filter((p) => p.alive && !p.isPlayer).forEach(assignNightBehavior);
  people.forEach((p) => {
    p.attackCd = 0;
    if (p.role === 'wolf' && p.alive) setWolfForm(p, false); // 夜の始まりは人間の姿で明かりを持つ
  });
  const guide = {
    wolf: '夜だ。今は人間の姿で明かりを持っている。Rキーで狼の姿になれば暗闇が見えて襲撃できるが、見られれば姿が議論材料になる。Cキー忍び足なら確実に襲える。ダッシュは足音でバレる。',
    seer: '夜だ。明かりの範囲しか見えない。占い道具は自分の家にある。帰って籠らないと占えない。Lキーで消灯できるが、見られていたら議論材料になる。',
    guard: '夜だ。明かりの範囲しか見えない。守る相手の家前へ行きEキーで見張れ。家で寝れば体力が回復する。',
    hunter: '夜だ。明かりの範囲しか見えない。見回りながら人狼を探せ。Fキーで撃てる。弾は2発。',
    villager: '夜だ。明かりの範囲しか見えない。自分の家でEキーを押して寝れば体力が回復する。襲撃に気づいたら中央の緊急の鐘へ走ってEキーで鳴らせ。全員が集まってくる。',
  }[player.role];
  say('夜', guide + `（夜明けまで約${NIGHT_LENGTH}秒）`);
  controls(''); // 夜は飛ばせない。時間経過で朝になる
  hud();
}

function nearestHouse() {
  return people.filter((p) => p.alive)
    .map((p) => ({ p, d: player.mesh.position.distanceTo(p.home) }))
    .sort((a, b) => a.d - b.d)[0];
}
function updatePrompt() {
  const el = $('prompt');
  if (state.phase !== 'night' || !player.alive || state.over) { el.style.display = 'none'; return; }
  if (state.playerHidden) {
    el.textContent = player.role === 'seer' && !state.seerDone
      ? '家に籠っている。占い道具で占う相手を選べ　E: 占わず外へ出る'
      : `家に籠っている（体力 ${Math.round(player.energy)}）　E: 起きて外へ出る`;
    el.style.display = 'block'; return;
  }
  if (!state.bellRung && player.mesh.position.distanceTo(bellPos) < 4.2) {
    el.textContent = '緊急の鐘　E: 鐘を鳴らして全員を集める';
    el.style.display = 'block'; return;
  }
  const near = nearestHouse();
  if (!near || near.d > 6.5) { el.style.display = 'none'; return; }
  const who = near.p.isPlayer ? '自分の家' : `${near.p.name}の家`;
  let action = 'E: ドアを叩く';
  if (near.p.isPlayer) action = player.role === 'seer' && !state.seerDone ? 'E: 家に入って占い道具で占う' : 'E: 家に入って寝る';
  else if (player.role === 'guard') action = `E: ${near.p.name}を見張る`;
  else if (player.role === 'wolf' && near.p.hidden) action = 'E: ドアを破る';
  el.textContent = `${who}　${action}`;
  el.style.display = 'block';
}

function onAction() {
  if (state.phase !== 'night' || !player.alive || state.over) return;
  if (state.playerHidden) {
    controls('');
    state.playerHidden = false; player.hidden = false; player.sleeping = false; player.mesh.visible = true;
    player.mesh.position.copy(frontOfHome(player, 0.86));
    setLantern(player, true, false);
    say('夜', `起きて外へ出た。体力は${Math.round(player.energy)}。闇が濃い。`);
    return;
  }
  if (!state.bellRung && player.mesh.position.distanceTo(bellPos) < 4.2) { ringBell(player); return; }
  const near = nearestHouse();
  if (!near || near.d > 6.5) { say('夜', '近くに家がない。'); return; }
  if (near.p.isPlayer) {
    state.playerHidden = true; player.hidden = true; player.mesh.visible = false;
    setLantern(player, false, false);
    if (player.role === 'seer' && !state.seerDone) {
      player.sleeping = false; // 籠って占い道具に向かう。占うまでは寝ない
      say('占い', '家に籠り、占い道具を広げた。誰を占う？');
      controls('');
      people.filter((q) => q.alive && q !== player && !player.knowledge.some((k) => k.startsWith(q.name)))
        .forEach((q) => button(`${q.name}を占う`, () => {
          if (!state.playerHidden || state.seerDone) return;
          state.seerDone = true;
          const result = q.role === 'wolf' ? '人狼だ' : '人狼ではない';
          player.knowledge.push(`${q.name}は${result}`);
          say('占い', `占い道具が示した。${q.name}は${result}。`);
          log('占い結果（あなただけ）', `${q.name}は${result}。`);
          controls('');
          button('そのまま寝る', () => { player.sleeping = true; controls(''); say('睡眠', '占いを終えて寝た。体力が回復していく。Eキーで起きられる。'); });
        }));
      return;
    }
    player.sleeping = true;
    say('睡眠', '家に入って寝た。体力が回復していく。外の気配には気づけない。Eキーで起きられる。');
    return;
  }
  if (player.role === 'wolf' && near.p.hidden) {
    // ドアを破る: 住民が逃げ出し、悲鳴と目撃リスク
    near.p.hidden = false; near.p.mesh.visible = true;
    near.p.mesh.position.copy(frontOfHome(near.p, 0.82));
    near.p.nightAction = 'flee';
    near.p.waypoints = [new THREE.Vector3(0, 0, -4), frontOfHome(near.p, 0.88)];
    recordWitnesses(player, near.p, 'ドアを破る');
    say('襲撃', `${near.p.name}の家のドアを破った！ 逃げ出したところを追え。`);
    return;
  }
  if (player.role === 'guard') {
    state.guardTarget = near.p;
    say('護衛', `${near.p.name}の家前で見張る。離れると守れない。`);
  } else {
    // ドアを叩く／訪問: 相手に見られるかもしれない
    const seen = Math.random() < 0.6;
    if (seen && !near.p.isPlayer) {
      const text = `${state.day}日目の夜、旅人（あなた）が自分の家のドアを叩きに来た`;
      if (!near.p.witnesses.includes(text)) near.p.witnesses.push(text);
    }
    say('夜', near.p.hidden
      ? `${near.p.name}の家だ。ドアを叩いたが、中は静かだ。`
      : `${near.p.name}の家だ。${near.p.name}は家にいないようだ。`);
  }
}

function onRoleAction() {
  if (state.phase !== 'night' || !player.alive || state.over || state.playerHidden) return;
  if (player.role === 'hunter') return shoot();
  if (player.role === 'wolf') {
    if (!player.wolfForm) { say('襲撃', '人間の姿では襲えない。Rキーで狼の姿になれ。'); return; }
    if (state.lungeCd > 0) return;
    state.lungeCd = 2.2;
    const fwd = new THREE.Vector3(Math.sin(player.mesh.rotation.y), 0, Math.cos(player.mesh.rotation.y));
    player.mesh.position.addScaledVector(fwd, 4.2);
    collide(player.mesh.position);
    say('飛びかかり', '闇の中を跳んだ。');
    return;
  }
  // 村人側の対抗手段は鐘・逃走・籠る。Fキーのアクションは無い
  say('夜', '対抗手段は逃げるか、家に籠るか、中央の緊急の鐘を鳴らすことだ。');
}

function shoot() {
  if (state.ammo <= 0) { say('銃', '弾がない。'); return; }
  state.ammo--; hud();
  const fwd = new THREE.Vector3(Math.sin(player.mesh.rotation.y), 0, Math.cos(player.mesh.rotation.y));
  const hit = people.filter((p) => p.alive && !p.isPlayer && !p.hidden).find((p) => {
    const to = p.mesh.position.clone().sub(player.mesh.position); const d = to.length();
    return d < 17 && to.normalize().dot(fwd) > 0.84;
  });
  state.history.push(`${state.day}日目の夜、銃声が響いた。`);
  if (hit) {
    say('銃声', `${hit.name}に命中した！`);
    recordWitnesses(player, hit, '撃つ');
    kill(hit, '撃たれて倒れた');
    const w = checkWin(); if (w) endGame(w);
  } else {
    say('銃声', '外れた。弾を無駄にした。');
  }
}

// 人狼AI: クールダウンを挟んで何回でも出撃する
function pickPrey(wolf) {
  const prey = people.filter((p) => p.alive && p.role !== 'wolf' && !p.hidden);
  if (!prey.length) return null;
  // 近い相手を優先しつつランダム性
  prey.sort((a, b) => a.mesh.position.distanceTo(wolf.mesh.position) - b.mesh.position.distanceTo(wolf.mesh.position));
  return prey[Math.floor(Math.random() * Math.min(3, prey.length))];
}
function wolfAiUpdate(w, dt) {
  if (state.bellRung) return;
  w.attackCd = Math.max(0, w.attackCd - dt);
  if (!w.huntTarget || !w.huntTarget.alive || w.huntTarget.hidden) {
    w.huntTarget = w.attackCd > 0 ? null : pickPrey(w);
    if (!w.huntTarget) {
      if (w.wolfForm) { setWolfForm(w, false); setLantern(w, true, false); } // 待機中は人間の姿で紛れる
      // 次の出撃まで物陰で待つ
      if (!w.targetPos) w.targetPos = new THREE.Vector3((Math.random() - 0.5) * 30, 0, 14 + Math.random() * 12);
      return;
    }
  }
  const t = w.huntTarget;
  w.targetPos = t.mesh.position.clone();
  // 隠密: 近づいたら明かりを消して忍び足。相手が警戒したら追いかける
  const distT = w.mesh.position.distanceTo(t.mesh.position);
  if (distT < 16 && !w.wolfForm) { setWolfForm(w, true); setLantern(w, false, false); }
  if (distT < 15 && t.alert <= 0) { setLantern(w, false); w.sneaking = true; }
  else if (t.alert > 0) { w.sneaking = false; }
  else if (distT >= 22) { w.sneaking = false; }
  if (w.mesh.position.distanceTo(t.mesh.position) < 1.55 && w.attackCd <= 0) {
    recordWitnesses(w, t, '襲いかかる');
    if (guardProtects(t)) {
      say('夜', '護衛が襲撃を防いだ！ 人狼は闇に消えた。');
      log('夜の出来事', '何者かが襲われたが、護衛に阻まれたらしい。');
      state.history.push(`${state.day}日目の夜: 襲撃があったが護衛に防がれた。`);
      w.attackCd = 16; w.huntTarget = null; w.sneaking = false;
      w.targetPos = new THREE.Vector3((Math.random() - 0.5) * 36, 0, 18);
    } else {
      kill(t, '人狼に襲われた');
      if (t.isPlayer) {
        say('襲撃', '人狼に捕まった……。');
        hud();
      }
      w.attackCd = 18; w.huntTarget = null; w.sneaking = false;
      w.targetPos = new THREE.Vector3((Math.random() - 0.5) * 36, 0, 18);
      const win = checkWin(); if (win) { endGame(win); }
    }
  }
}
// 村人AIが家に着いたら籠る／訪問先から帰る等の遷移
function npcNightTransitions(p) {
  if (!p.alive || p.isPlayer || p.role === 'wolf' || state.bellRung) return;
  if (p.nightAction === 'bell-run' && p.mesh.position.distanceTo(bellPos) < 3.2) { ringBell(p); return; }
  if (p.nightAction === 'home' && !p.targetPos && !p.hidden) {
    if (p.mesh.position.distanceTo(p.home) < 5) {
      p.hidden = true; p.sleeping = true; p.mesh.visible = false;
      setLantern(p, false, false); // 家に入って寝る
    }
  }
  if (p.nightAction === 'seer-home' && !p.targetPos && !p.hidden) {
    if (p.mesh.position.distanceTo(p.home) < 5) {
      p.hidden = true; p.sleeping = true; p.mesh.visible = false;
      setLantern(p, false, false); // 帰宅して籠り、占い道具で占ってから寝る
      if (!p.seerDoneNight && p.seerTarget && p.seerTarget.alive) {
        p.seerDoneNight = true;
        p.knowledge.push(`${p.seerTarget.name}は${p.seerTarget.role === 'wolf' ? '人狼' : '人狼ではない'}`);
      }
    }
  }
  // 明かりの選択: 勇敢な村人は途中で消して様子を見る
  if (!p.hidden && p.lightPlan === 'brave' && p.lanternOn && Math.random() < 0.002) {
    setLantern(p, false);
    setTimeout(() => { if (p.alive && state.phase === 'night' && !p.hidden) setLantern(p, true, false); }, 9000 + Math.random() * 8000);
  }
  if (p.nightAction === 'flee' && !p.targetPos && !p.waypoints.length) {
    p.nightAction = 'home';
    p.targetPos = frontOfHome(p, 0.9);
  }
  // 護衛AIは守る相手の近くに留まる
  if (p.nightAction === 'guard' && state.guardTarget && state.guardTarget.alive && !p.targetPos) {
    const anchor = state.guardTarget.hidden ? frontOfHome(state.guardTarget, 0.8) : state.guardTarget.mesh.position;
    if (p.mesh.position.distanceTo(anchor) > 6) p.targetPos = anchor.clone();
  }
}
// プレイヤーが人狼: 近づけば襲える。クールダウンで連続出撃を制限
function playerWolfUpdate(dt) {
  if (state.bellRung) return; // 鐘の後は全員の目があり襲えない
  player.attackCd = Math.max(0, player.attackCd - dt);
  state.lungeCd = Math.max(0, state.lungeCd - dt);
  if (player.role !== 'wolf' || !player.wolfForm || !player.alive || player.attackCd > 0) return;
  const victim = people.find((p) => p.alive && !p.isPlayer && p.role !== 'wolf' && !p.hidden
    && p.mesh.position.distanceTo(player.mesh.position) < 1.65);
  if (!victim) return;
  recordWitnesses(player, victim, '襲いかかる');
  if (guardProtects(victim)) {
    say('襲撃', '護衛に阻まれた！ 離れて仕切り直せ。');
    player.attackCd = 14;
  } else {
    kill(victim, '人狼に襲われた');
    say('襲撃', `${victim.name}を襲った。悲鳴が響いた。次の標的を探すか、身を隠せ。`);
    player.attackCd = 14;
    const w = checkWin(); if (w) endGame(w);
  }
}

function nightUpdate(dt) {
  state.nightTimer -= dt;
  // 睡眠と疲労
  for (const p of people) {
    if (!p.alive) continue;
    if (p.sleeping) p.energy = Math.min(100, p.energy + dt * 1.6);
    else p.energy = Math.max(8, p.energy - dt * 0.32);
  }
  noiseUpdate(dt);
  // 名札は視界範囲内の相手だけ
  const sight = sightRadius(player);
  for (const p of people) {
    if (p.isPlayer || !p.mesh.userData.label) continue;
    p.mesh.userData.label.visible = p.alive && !p.hidden
      && p.mesh.position.distanceTo(player.mesh.position) < sight;
  }
  if (Math.floor(state.nightTimer * 2) !== Math.floor((state.nightTimer + dt) * 2)) hud();
  $('nightTimerBar').style.width = `${Math.max(0, state.nightTimer / NIGHT_LENGTH) * 100}%`;
  people.filter((p) => p.alive && p.role === 'wolf' && !p.isPlayer).forEach((w) => wolfAiUpdate(w, dt));
  people.forEach(npcNightTransitions);
  playerWolfUpdate(dt);
  if (state.nightTimer <= 0 && !state.over) dawn();
}

// ---------- 朝 ----------
function dawn() {
  state.day++;
  state.phase = 'morning';
  $('nightTimer').style.display = 'none';
  scene.fog.density = 0.016; moon.intensity = 1.15; hemi.intensity = 0.9;
  scene.background.set(0x2a3550);
  setStreetLamps(true);
  people.forEach((p) => {
    p.sleeping = false; p.sneaking = false;
    setLantern(p, false, false);
    p.mesh.userData.lantern.visible = false;
    if (p.mesh.userData.label) p.mesh.userData.label.visible = p.alive;
    if (p.windowMesh) p.windowMesh.material.color.set(0xffca6b);
  });
  people.forEach((p) => {
    setWolfForm(p, false);
    p.hidden = false; p.mesh.visible = true;
    p.waypoints = []; p.targetPos = null;
  });
  state.playerHidden = false; player.hidden = false; player.mesh.visible = true;
  setPhase(`${state.day}日目・朝`);
  gatherAtHall();
  const w = checkWin();
  if (w) { endGame(w); return; }
  if (!player.alive) {
    setPhase('あなたは死んだ');
    say('――', 'あなたは死んだ。村の行く末を見守ることしかできない。');
    controls(''); button('もう一度遊ぶ', () => location.reload());
    state.phase = 'dead';
    return;
  }
  const deaths = state.deathsTonight;
  if (deaths.length) {
    say('朝', `朝が来た。${deaths.map((p) => p.name).join('と')}が人狼に襲われて死んでいた。住民が公民館前に集まってくる。`);
    log('朝の発表', `犠牲者: ${deaths.map((p) => p.name).join('、')}`);
  } else {
    say('朝', '朝が来た。昨夜は誰も死ななかった。住民が公民館前に集まってくる。');
    log('朝の発表', '犠牲者はいなかった。');
  }
  controls('');
  button('公民館で議論を始める', discussionRound);
  hud();
}

// ---------- 導入 ----------
function intro() {
  state.phase = 'intro';
  setPhase('1日目・夕方');
  hud();
  say('霧の村', `あなたは旅人。村に人狼が紛れ込んでいる。あなたの役職は「${ROLE_JP[player.role]}」。${ROLE_DESC[player.role]} 1日目は処刑投票を行わず、まず夜を迎える。`);
  log('村の掟', '1日目の夜は処刑なし。夜は役職の行動を自分の足で行い、翌朝に犠牲者を発表してから公民館で議論・投票する。人狼は夜に何回でも出撃できる。');
  controls('');
  button('1日目の夜を迎える', startNight);
  button('村を歩いてみる', () => { say('村', 'WASDで歩ける。準備ができたら夜を迎えよう。'); controls(''); button('1日目の夜を迎える', startNight); });
}
showRoleCard();

// QA用フック
window.__WEREWOLF__ = { people, player, state, discussionRound, startNight, dawn, showRoleCard, intro, setLantern, sightRadius, noiseRadiusOf, noiseUpdate, onAction, assignNightBehavior, npcNightTransitions, ringBell, bellPos, NIGHT_LENGTH, setWolfForm, getCam: () => ({ camYaw, camPitch }) };

// ---------- ループ ----------
const clock = new THREE.Clock();
const camPos = new THREE.Vector3(0, 8, 20);
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  movePlayer(dt);
  people.filter((p) => !p.isPlayer).forEach((p) => moveNpc(p, dt));
  if (state.phase === 'night' && !state.over) nightUpdate(dt);
  people.forEach((p) => animatePerson(p, dt, t));
  updatePrompt();
  const target = player.mesh.position;
  // 一人称: 目の位置から、明かりの範囲だけが見える
  player.mesh.visible = false;
  const eye = new THREE.Vector3(target.x, target.y + 2.08, target.z);
  const fwd = new THREE.Vector3(-Math.sin(camYaw) * Math.cos(camPitch), -Math.sin(camPitch), -Math.cos(camYaw) * Math.cos(camPitch));
  // 視界表現: 明かりの範囲しか分からない
  const vig = $('vignette');
  if (state.phase === 'night') {
    vig.style.background = player.sleeping
      ? 'radial-gradient(ellipse at center, rgba(0,0,0,.88) 30%, rgba(0,0,0,.99) 78%)'
      : player.role === 'wolf' && player.wolfForm
        ? 'radial-gradient(ellipse at center, rgba(10,30,18,.25) 30%, rgba(2,10,6,.88) 78%)'
        : player.lanternOn
          ? 'radial-gradient(ellipse at center, transparent 22%, rgba(0,0,0,.96) 62%)'
          : 'radial-gradient(ellipse at center, rgba(0,0,0,.85) 8%, rgba(0,0,0,.995) 42%)';
  } else {
    vig.style.background = 'radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.55) 100%)';
  }
  camera.position.copy(eye);
  camera.lookAt(eye.clone().add(fwd));
  // 一人称の手元明かり（自分の体は描かないので光源を目元に置く）
  eyeLight.position.copy(eye).addScaledVector(fwd, 0.6);
  eyeLight.intensity = state.phase === 'night' && player.lanternOn && !player.sleeping ? 11 : 0;
  renderer.render(scene, camera);
}
animate();
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
