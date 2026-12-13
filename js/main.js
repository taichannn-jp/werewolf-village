import * as THREE from 'three';
import { generateDiscussion, generateReplies, generatePrivateReply, decideNightActions } from './ai.js';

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
  memory: [], plan: '', reflection: '', stuckPos: null, stuckTimer: 0,
}));
const player = people[0];

const NIGHT_LENGTH = 55; // 実測調整: 家間隔約22.5・中心から家30〜35。忍び足では一晩1人程度が限界
const LUNGE_CD = 2.2;   // 飛びかかりのクールダウン（秒）
const ATTACK_CD = 14;   // プレイヤー人狼の襲撃クールダウン（秒）
const state = {
  day: 1, phase: 'card', history: [], playerSaid: '', votes: {},
  nightTimer: 0, guardTarget: null, seerDone: false,
  ammo: 2, over: false, discussionBusy: false,
  deathsTonight: [], playerHidden: false,
  lungeCd: 0, startedAt: 0, bellRung: false, bellTimer: 0, chatTarget: null, chatBusy: false,
  aiPaused: false, aiTickTimer: 0, aiBusy: false, aiDecided: false,
  recordOpen: false, unread: 0,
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
const eyeLight = new THREE.PointLight(0xffbe5a, 0, 8.5, 2.1); scene.add(eyeLight);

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
  // 役職が分かる装備・見た目の差は付けない（占い師ペンダント・護衛の盾・狩人の銃等は除去済み）。
  // 自分の役職は本人にだけ見えるHUDと役職カードでのみ表示する。
  // ランタン（左手。夜、明かりの範囲だけが見える）
  const lantern = new THREE.Group();
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.34, 8, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.6, side: THREE.DoubleSide }));
  lantern.add(cage);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffd97a }));
  lantern.add(flame);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 8), new THREE.MeshStandardMaterial({ color: 0x2c2c34, roughness: 0.7 }));
  cap.position.y = 0.24; lantern.add(cap);
  const lanternLight = new THREE.PointLight(0xffbe5a, 0, 8.5, 2.1);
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
  return p.lanternOn ? 8 : 2.5;
}
function setLantern(p, on, witnessed = true) {
  if (p.lanternOn === on) return;
  const wasOn = p.lanternOn;
  p.lanternOn = on;
  const u = p.mesh.userData;
  u.lantern.visible = state.phase === 'night' && p.alive;
  u.flame.material.color.set(on ? 0xffd97a : 0x333338);
  u.lanternLight.intensity = on ? 6.5 : 0;
  if (witnessed && wasOn && !on && state.phase === 'night') {
    // 明かりを消した瞬間を見ていた者は、それを覚えている
    for (const w of people) {
      if (!w.alive || w === p || w.isPlayer || w.hidden) continue;
      const d = w.mesh.position.distanceTo(p.mesh.position);
      if (d < sightRadius(w)) {
        const who = p.isPlayer ? '旅人（あなた）' : p.name;
        const text = `${state.day}日目の夜、${who}が明かりを消して闇に紛れるのを見た`;
        if (!w.witnesses.includes(text)) { w.witnesses.push(text); remember(w, text, 7); }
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
          if (!w.witnesses.includes(text)) { w.witnesses.push(text); remember(w, text, 9); }
        }
        const wasCalm = w.alert <= 0;
        w.alert = 6;
        if (w.nightAction !== 'flee' && w.nightAction !== 'bell-run') {
          // 即時の逃走は反射として実行する。鐘へ走るか家へ逃げるかは実AIが次ティックで決める
          w.waypoints = [];
          w.nightAction = 'flee';
          const away = w.mesh.position.clone().sub(src.mesh.position).setY(0).normalize().multiplyScalar(16).add(w.mesh.position);
          away.x = Math.max(-50, Math.min(50, away.x)); away.z = Math.max(-50, Math.min(50, away.z));
          w.targetPos = away;
          if (wasCalm) requestAiTick(`${w.name}が${src.wolfForm ? '狼の姿の' : ''}何かの足音に気づいて逃げ出した。鐘へ走るか、家へ逃げるか等を決めること。`);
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

// ---------- 記憶ストリーム（Generative Agents: 観察を重要度つきで記録し、想起して判断に使う） ----------
let memorySeq = 0;
function remember(person, text, importance = 5) {
  if (!person || person.isPlayer) return;
  person.memory.push({ seq: memorySeq++, day: state.day, text, importance });
  if (person.memory.length > 80) person.memory.splice(0, person.memory.length - 80);
}
function observeAll(text, importance = 5, except = null) {
  for (const q of people) if (q.alive && q !== except) remember(q, text, importance);
}

// ---------- UI ----------
const $ = (id) => document.getElementById(id);
function setPhase(t) { $('phase').textContent = t; }
function say(speaker, line) { $('speaker').textContent = speaker; $('line').textContent = line; }
const AVATAR_COLORS = ['#ffd97a','#a8d0e8','#f2b8c6','#b8e6b0','#d8c8f2','#f2d0a8','#a8e6dd','#f2a8a8','#c8d8f2'];
function avatarColor(name) {
  const i = people.findIndex((p) => p.name === name);
  return AVATAR_COLORS[(i >= 0 ? i : name.length) % AVATAR_COLORS.length];
}
function log(who, text) {
  // グループLINE風: 自分は右の緑吹き出し、相手は左の白吹き出し＋名前とアイコン、システムは中央
  const mine = who === 'あなた';
  const system = ['朝の発表','投票結果','悲鳴','緊急の鐘','村の掟','夜の出来事','システム','占い結果（あなただけ）'].includes(who);
  const d = document.createElement('div');
  d.className = 'msg' + (mine ? ' mine' : system ? ' system' : '');
  if (!system) {
    const av = document.createElement('div');
    av.className = 'avatar'; av.style.background = avatarColor(who);
    av.textContent = who.slice(0, 1);
    d.appendChild(av);
  }
  const body = document.createElement('div'); body.className = 'body';
  if (!system) {
    const w = document.createElement('div'); w.className = 'who'; w.textContent = who;
    body.appendChild(w);
  }
  const b = document.createElement('div'); b.className = 'bubble';
  b.textContent = system ? `${who}: ${text}` : text;
  body.appendChild(b);
  d.appendChild(body);
  $('log').appendChild(d); $('log').scrollTop = $('log').scrollHeight;
  // 記録を閉じている間は未読バッジで知らせ、重要な出来事はトーストでも出す
  if (!state.recordOpen) {
    state.unread++;
    updateRecordBadge();
    if (system && who !== '村の掟') toast(who, text);
  }
}
function updateRecordBadge() {
  const b = $('recordBadge');
  b.style.display = state.unread > 0 ? 'inline-flex' : 'none';
  b.textContent = state.unread > 99 ? '99+' : String(state.unread);
}
function toast(who, text) {
  const box = $('toasts');
  while (box.children.length >= 3) box.firstChild.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  const b = document.createElement('b'); b.textContent = who;
  t.appendChild(b); t.appendChild(document.createTextNode(text));
  box.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, 4600);
}
// 村の記録は開閉式。初期状態は閉じ、入力が必要な場面だけ自動で開く
function setRecordOpen(on) {
  state.recordOpen = on;
  $('chatPanel').classList.toggle('closed', !on);
  if (on) {
    state.unread = 0; updateRecordBadge();
    $('toasts').innerHTML = '';
    $('log').scrollTop = $('log').scrollHeight;
  }
}
$('recordTab').onclick = () => setRecordOpen(!state.recordOpen);
$('chatClose').onclick = () => setRecordOpen(false);
function hud() {
  const alive = people.filter((p) => p.alive).length;
  const phaseLabel = { card: '役職確認', intro: '夕方', night: '夜', emergency: '緊急議論', morning: '朝', discussion: '議論', vote: '投票', dead: '死亡', end: '決着' }[state.phase] || '';
  $('hud').innerHTML =
    `<div class="hudDay">${state.day}日目<small>${phaseLabel}</small></div>` +
    `<div class="hudRow"><span class="dot"></span>生存 ${alive}人` +
    `<span class="roleTag${player.role === 'wolf' ? ' wolf' : ''}">${ROLE_JP[player.role]}</span></div>`;
  refreshGuide();
}
// 体力・息・状態チップ（毎フレーム更新。DOM再構築は状態が変わった時だけ）
let lastChips = '';
function updateVitals() {
  $('energyFill').style.width = `${Math.max(0, Math.min(100, player.energy))}%`;
  $('staminaFill').style.width = `${Math.max(0, Math.min(1, stamina)) * 100}%`;
  $('staminaRow').style.display = state.phase === 'night' && !state.playerHidden ? 'flex' : 'none';
  const chips = [];
  if (state.phase === 'night') {
    if (player.role === 'wolf') chips.push(player.wolfForm ? '<span class="stateChip wolfOn">狼の姿</span>' : '<span class="stateChip">人間の姿</span>');
    chips.push(`<span class="stateChip${player.lanternOn ? ' on' : ''}">明かり ${player.lanternOn ? '点灯' : '消灯'}</span>`);
    if (player.sneaking) chips.push('<span class="stateChip on">忍び足</span>');
    if (player.sleeping) chips.push('<span class="stateChip on">睡眠中・回復</span>');
    if (state.bellRung) chips.push('<span class="stateChip wolfOn">鐘・集合中</span>');
  }
  const key = chips.join('');
  if (key !== lastChips) { lastChips = key; $('stateChips').innerHTML = key; }
}

// フェーズごとに「今やること」1行と、今使えるキーだけを表示する
let lastGuide = '';
function refreshGuide() {
  const role = player.role;
  let objective = '', hint = '';
  const move = 'WASD 移動 / ドラッグ 見回し';
  switch (state.phase) {
    case 'card':
      objective = '役職カードをめくって、自分の役職を確認する'; break;
    case 'intro':
      objective = '村を見て回るか、<b>1日目の夜を迎える</b>（初日は処刑なし）';
      hint = move + ' / T 近くの人と話す'; break;
    case 'night':
      if (state.aiPaused) objective = '住民たちが今夜の行動を考えている（接続できていない場合は再試行）';
      else if (state.bellRung) objective = '鐘が鳴った。全員が中央に集まってくる';
      else if (state.playerHidden) objective = role === 'seer' && !state.seerDone
        ? '占い道具で<b>占う相手を選ぶ</b>（Eで外へ出る）'
        : '家に籠って寝ている（体力回復中）。<b>E</b>で起きて外へ出る';
      else objective = {
        wolf: player.wolfForm ? '狼の姿で<b>襲撃する</b>。見られれば議論材料になる' : '<b>R</b>で狼の姿になって襲撃する。人間の姿では明かりを持って紛れる',
        seer: '自分の家に帰って籠り、<b>占い道具で占う</b>',
        guard: '守る相手の家前へ行き、<b>E</b>で見張る',
        hunter: '見回って人狼を探す。<b>F</b>で撃てる（弾' + state.ammo + '発）',
        villager: '家に籠って寝るか、見回る。襲撃に気づいたら<b>中央の鐘</b>へ走ってEで鳴らす',
      }[role];
      hint = state.playerHidden ? 'E 外へ出る'
        : move + ' / Shift 走る（足音） / C 忍び足 / L 明かり / E 行動'
          + (role === 'wolf' ? ' / R 姿を変える' + (player.wolfForm ? ' / F 飛びかかる' : '') : '')
          + (role === 'hunter' ? ' / F 撃つ' : '')
          + ' / T 近くの人と話す';
      break;
    case 'emergency':
      objective = '緊急議論中。<b>発言して</b>、終わったら朝を迎える';
      hint = '入力欄に書いて送信（何回でも発言できる）'; break;
    case 'morning':
      objective = '犠牲者を確認して、<b>公民館で議論を始める</b>';
      hint = move + ' / T 近くの人と話す'; break;
    case 'discussion':
      objective = '議論中。<b>発言して</b>疑いを絞り、決まったら投票へ進む';
      hint = '入力欄に書いて送信（何回でも発言できる）'; break;
    case 'vote':
      objective = '<b>処刑する相手を選ぶ</b>（棄権もできる）'; break;
    case 'dead':
      objective = 'あなたは死んだ。村の行く末を見守る'; break;
    case 'end':
      objective = '決着がついた'; break;
    default:
      objective = ''; break;
  }
  if (state.chatTarget) { objective = `${state.chatTarget.name}と話している。入力欄から発言する`; hint = '送信で発言 / 会話を終えるボタンで戻る'; }
  const key = objective + '|' + hint;
  if (key === lastGuide) return;
  lastGuide = key;
  $('objective').innerHTML = objective ? '<span class="objLabel">今やること</span>' + objective : '';
  $('objective').style.display = objective ? 'block' : 'none';
  // 操作ガイドはキーキャップ＋短い言葉のチップ列（今使えるキーだけ）
  $('hint').innerHTML = hint ? hint.split(' / ').map((seg) => {
    const m = seg.match(/^(WASD|Shift|ドラッグ|[A-Z])(\s|　)?(.*)$/);
    return m ? `<span class="hintItem"><kbd>${m[1]}</kbd>${m[3] || ''}</span>` : `<span class="hintItem">${seg}</span>`;
  }).join('') + '<span class="hintItem"><kbd>M</kbd>村の記録</span>' : '';
  $('hint').style.display = hint ? 'flex' : 'none';
  refreshAbilities();
}

// ---------- 行動スロット（右下。クールダウンは扇形ゲージ＋残り秒数） ----------
const SLOT_ICON = {
  lunge: '<svg viewBox="0 0 24 24" fill="none" stroke="#ffd97a" stroke-width="2" stroke-linecap="round"><path d="M3 19 L10 12 M7 20 L14 13"/><path d="M13 4 l7 7 M20 4 l-1 6 M20 11 l-6-1" stroke="#ff6a5e"/></svg>',
  claw: '<svg viewBox="0 0 24 24" fill="none" stroke="#ff6a5e" stroke-width="2.2" stroke-linecap="round"><path d="M6 3 C6 10 5 16 3 21 M12 3 C12 10 11 16 9 21 M18 3 C18 10 17 16 15 21"/></svg>',
  form: '<svg viewBox="0 0 24 24" fill="#c8c8d4"><path d="M5 21 L8 9 L4 5 L10 7 L12 3 L14 7 L20 5 L16 9 L19 21 Z"/><circle cx="9.5" cy="13" r="1.3" fill="#ff5544"/><circle cx="14.5" cy="13" r="1.3" fill="#ff5544"/></svg>',
  lantern: '<svg viewBox="0 0 24 24" fill="none" stroke="#ffd97a" stroke-width="2" stroke-linecap="round"><path d="M9 3 h6 M10 3 v2 M14 3 v2"/><rect x="7" y="5" width="10" height="13" rx="2"/><circle cx="12" cy="11.5" r="2.6" fill="#ffd97a" stroke="none"/><path d="M8 21 h8"/></svg>',
  sneak: '<svg viewBox="0 0 24 24" fill="none" stroke="#a8d0e8" stroke-width="2" stroke-linecap="round"><path d="M4 17 q4-1 5-5 l1-4 M13 20 q4-1 5-5 l1-4"/><circle cx="10" cy="5" r="1.6" fill="#a8d0e8" stroke="none"/><circle cx="19" cy="8" r="1.6" fill="#a8d0e8" stroke="none"/></svg>',
  action: '<svg viewBox="0 0 24 24" fill="none" stroke="#f2ecdc" stroke-width="2" stroke-linecap="round"><path d="M9 11.5 V5 a1.8 1.8 0 0 1 3.6 0 v5 l4.6 1.2 a2 2 0 0 1 1.4 2.4 l-1 5 A3 3 0 0 1 14.6 21 H12 a5 5 0 0 1-4-2.2 L5.4 15 a1.9 1.9 0 0 1 3-2.3 L9 14"/></svg>',
  talk: '<svg viewBox="0 0 24 24" fill="none" stroke="#8de969" stroke-width="2" stroke-linecap="round"><path d="M4 5 h16 v11 H10 l-5 4 v-4 H4 Z"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="#ffd97a" stroke-width="2" stroke-linecap="round"><path d="M12 3 a6 6 0 0 1 6 6 c0 4 1.4 5.6 2.4 6.6 H3.6 C4.6 14.6 6 13 6 9 a6 6 0 0 1 6-6Z"/><circle cx="12" cy="19.4" r="1.9" fill="#ffd97a" stroke="none"/></svg>',
  gun: '<svg viewBox="0 0 24 24" fill="none" stroke="#e8c87a" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="1.6" fill="#e8c87a" stroke="none"/><path d="M12 1.5 V6 M12 18 v4.5 M1.5 12 H6 M18 12 h4.5"/></svg>',
};
let abilitySlots = [];
let lastAbilityKey = '';
function abilityDefs() {
  const role = player.role;
  if (!player.alive || state.over) return [];
  if (state.phase === 'night') {
    if (state.playerHidden) return [{ id: 'action', key: 'E', label: '外へ出る', icon: 'action' }];
    const base = [
      { id: 'action', key: 'E', label: '行動', icon: 'action' },
      { id: 'lantern', key: 'L', label: '明かり', icon: 'lantern', active: player.lanternOn },
      { id: 'sneak', key: 'C', label: '忍び足', icon: 'sneak', active: player.sneaking },
    ];
    if (role === 'wolf') return [
      { id: 'lunge', key: 'F', label: '飛びかかる', icon: 'lunge', cd: () => state.lungeCd, cdMax: LUNGE_CD,
        disabled: !player.wolfForm, note: player.wolfForm ? '' : '狼の姿で' },
      { id: 'claw', key: '', label: '襲撃', icon: 'claw', cd: () => player.attackCd, cdMax: ATTACK_CD,
        disabled: !player.wolfForm || state.bellRung, note: state.bellRung ? '鐘の後は不可' : player.wolfForm ? '近づくと襲う' : '狼の姿で' },
      { id: 'form', key: 'R', label: player.wolfForm ? '人間に戻る' : '狼になる', icon: 'form', active: player.wolfForm },
      ...base,
    ];
    if (role === 'hunter') return [
      { id: 'gun', key: 'F', label: '撃つ', icon: 'gun', ammo: state.ammo, disabled: state.ammo <= 0, note: state.ammo <= 0 ? '弾切れ' : '' },
      ...base,
      { id: 'bell', key: '', label: '緊急の鐘', icon: 'bell', disabled: state.bellRung, note: state.bellRung ? '使用済み' : '中央でE' },
    ];
    return [...base,
      { id: 'bell', key: '', label: '緊急の鐘', icon: 'bell', disabled: state.bellRung, note: state.bellRung ? '使用済み' : '中央でE' },
      { id: 'talk', key: 'T', label: '話す', icon: 'talk' }];
  }
  if (['intro', 'morning'].includes(state.phase)) return [{ id: 'talk', key: 'T', label: '話しかける', icon: 'talk' }];
  return [];
}
function refreshAbilities() {
  const defs = abilityDefs();
  const key = defs.map((d) => d.id + d.label + (d.active ? 1 : 0) + (d.disabled ? 1 : 0) + (d.note || '') + (d.ammo ?? '')).join('|');
  if (key === lastAbilityKey) return;
  lastAbilityKey = key;
  const box = $('abilities');
  box.innerHTML = '';
  abilitySlots = defs.map((d) => {
    const el = document.createElement('div');
    el.className = 'slot' + (d.disabled ? ' disabled' : ' ready') + (d.active ? ' active' : '');
    el.innerHTML =
      `<div class="slotBox">` +
      (d.key ? `<span class="slotKey">${d.key}</span>` : '') +
      `<div class="slotIcon">${SLOT_ICON[d.icon]}</div>` +
      `<div class="slotCd"></div><div class="slotCdNum"></div>` +
      (d.ammo != null ? `<div class="slotAmmo">${'<i></i>'.repeat(d.ammo)}${'<i class="spent"></i>'.repeat(Math.max(0, 2 - d.ammo))}</div>` : '') +
      `</div><div class="slotLabel">${d.label}</div><div class="slotNote">${d.note || ''}</div>`;
    box.appendChild(el);
    return { def: d, el, cdEl: el.querySelector('.slotCd'), numEl: el.querySelector('.slotCdNum'), wasCd: false };
  });
}
// クールダウンの扇形ゲージ＋残り秒数。使えるようになった瞬間に光る
function updateAbilities() {
  for (const s of abilitySlots) {
    if (!s.def.cd) continue;
    const remain = Math.max(0, s.def.cd());
    const frac = s.def.cdMax > 0 ? remain / s.def.cdMax : 0;
    if (remain > 0.03) {
      s.cdEl.style.display = 'block';
      s.cdEl.style.background = `conic-gradient(rgba(4,6,12,.78) ${frac * 360}deg, rgba(4,6,12,.18) ${frac * 360}deg)`;
      s.numEl.style.display = 'flex';
      s.numEl.textContent = remain >= 10 ? String(Math.ceil(remain)) : remain.toFixed(1);
      s.el.classList.remove('ready');
      s.wasCd = true;
    } else {
      s.cdEl.style.display = 'none';
      s.numEl.style.display = 'none';
      if (!s.def.disabled) s.el.classList.add('ready');
      if (s.wasCd && !s.def.disabled) {
        s.wasCd = false;
        s.el.classList.remove('justReady'); void s.el.offsetWidth; s.el.classList.add('justReady');
      }
    }
  }
}

// ---------- レーダー（左下・円形。住民は視界範囲内だけ表示し夜の情報非対称を壊さない） ----------
let minimapTimer = 0;
function drawMinimap() {
  const cv = $('minimap'), ctx = cv.getContext('2d');
  const S = cv.width, C = S / 2, RANGE = 40; // 表示半径（ワールド単位）
  const scale = C / RANGE;
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = state.phase === 'night' ? '#0a0f1c' : '#16202e';
  ctx.fillRect(0, 0, S, S);
  const px = player.mesh.position.x, pz = player.mesh.position.z;
  const toMap = (x, z) => [C + (x - px) * scale, C + (z - pz) * scale];
  // 広場・公民館・家
  ctx.fillStyle = 'rgba(255,255,255,.07)';
  let [ax, ay] = toMap(0, 0); ctx.beginPath(); ctx.arc(ax, ay, 13 * scale, 0, 7); ctx.fill();
  const [hx, hy] = toMap(hallPos.x, hallPos.z);
  ctx.fillStyle = 'rgba(255,217,122,.5)'; ctx.fillRect(hx - 14, hy - 9, 28, 18);
  for (const p of people) {
    const [x, y] = toMap(p.home.x, p.home.z);
    ctx.fillStyle = p.isPlayer ? '#ffd97a' : 'rgba(242,236,220,.55)';
    ctx.beginPath(); ctx.arc(x, y, p.isPlayer ? 5 : 4, 0, 7); ctx.fill();
    if (p.isPlayer) { ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.stroke(); }
  }
  // 緊急の鐘（金色の菱形。範囲外なら縁に寄せる）
  let [bx, by] = toMap(bellPos.x, bellPos.z);
  const bd = Math.hypot(bx - C, by - C), maxR = C - 14;
  if (bd > maxR) { bx = C + (bx - C) / bd * maxR; by = C + (by - C) / bd * maxR; }
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath(); ctx.moveTo(bx, by - 8); ctx.lineTo(bx + 6, by); ctx.lineTo(bx, by + 8); ctx.lineTo(bx - 6, by); ctx.closePath(); ctx.fill();
  // 住民（視界範囲内だけ）
  const sight = sightRadius(player);
  for (const p of people) {
    if (p.isPlayer || !p.alive || p.hidden) continue;
    if (p.mesh.position.distanceTo(player.mesh.position) > sight) continue;
    const [x, y] = toMap(p.mesh.position.x, p.mesh.position.z);
    ctx.fillStyle = '#f2ecdc';
    ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  // 自分（向きの矢印）
  ctx.save();
  ctx.translate(C, C); ctx.rotate(-camYaw);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(242,236,220,.8)';
  ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('N', C, 24);
}

function controls(html) { $('controls').innerHTML = html; }
function button(label, fn, disabled = false) {
  const b = document.createElement('button'); b.textContent = label; b.disabled = disabled;
  b.onclick = fn; $('controls').appendChild(b); return b;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let thinkingTimer = null;
function showThinking(on) {
  $('thinking').style.display = on ? 'flex' : 'none';
  if (on) {
    const t0 = Date.now();
    $('thinkingSub').textContent = 'AI住民が判断している';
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
  for (const id of ['dialogue', 'hud', 'leftBottom', 'abilities', 'recordTab', 'hint', 'topBar', 'crosshair']) $(id).style.visibility = 'hidden';
  setRecordOpen(false);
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
      for (const id of ['dialogue', 'hud', 'leftBottom', 'abilities', 'recordTab', 'hint', 'topBar', 'crosshair']) $(id).style.visibility = 'visible';
      intro();
    }
  };
}

// ---------- 移動・カメラ ----------
const keys = {};
function typingInInput() {
  const a = document.activeElement;
  return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
}
addEventListener('keydown', (e) => {
  if (typingInInput()) return; // チャット入力中はWASD等の移動・アクションキーを無効化
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (k === 't') { e.preventDefault(); tryTalkNearby(); }
  if (k === 'm') { setRecordOpen(!state.recordOpen); }
  if (k === 'escape' && state.recordOpen && !state.chatTarget) setRecordOpen(false);
  if (k === 'escape' && state.chatTarget) closePrivateChat();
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
addEventListener('focusin', (e) => { if (e.target.tagName === 'INPUT') for (const k in keys) keys[k] = false; });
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
  if (!player.alive || state.over || state.playerHidden || state.chatTarget
      || !['intro', 'night', 'morning'].includes(state.phase)) return;
  const f = (keys['w'] ? 1 : 0) - (keys['s'] ? 1 : 0);
  const r = (keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0);
  const dash = keys['shift'] && !player.sneaking && stamina > 0.02 && (f || r);
  const staminaCap = 0.35 + 0.65 * (player.energy / 100); // 睡眠不足だと息が続かない
  stamina = Math.max(0, Math.min(staminaCap, stamina + (dash ? -dt * 0.3 : dt * 0.22)));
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
  const paceSpeed = p.pace === 'sneak' ? 1.6 : p.pace === 'dash' ? 5.2 : 2.6;
  const sp = (p.nightAction === 'flee' || p.nightAction === 'bell-run') ? 4.6
    : paceSpeed * (state.phase === 'night' && p.role === 'wolf' && p.wolfForm && p.pace !== 'sneak' ? 1.5 : 1) * (0.82 + 0.18 * (p.energy / 100));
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
  observeAll(`${state.day}日目、${p.name}が${cause}`, 9, p);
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
    if (d < radius) {
      const form = attacker.role === 'wolf' ? (attacker.wolfForm ? '狼の姿の' : '人間の姿の') : '';
      const text = `${state.day}日目の夜、${victim.name}の近くで${form}${attacker.isPlayer ? '旅人（あなた）' : attacker.name}らしい影が${what}のを見た`;
      if (!w.witnesses.includes(text)) { w.witnesses.push(text); remember(w, text, 10); }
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


// ---------- チャット（グループLINE風パネルの入力欄） ----------
function setChatInput(on, title) {
  $('chatInputRow').style.display = on ? 'flex' : 'none';
  if (title) $('chatTitle').textContent = title;
  if (on) setRecordOpen(true); // 議論・緊急議論・個別会話は入力欄が要るので開く
}
async function sendChat() {
  const input = $('chatInput');
  const text = input.value.trim();
  if (!text || state.chatBusy) return;
  input.value = '';
  state.chatBusy = true;
  log('あなた', text);
  state.history.push(`あなた: ${text}`);
  try {
    if (state.chatTarget) {
      const target = state.chatTarget;
      showThinking(true); $('thinkingText').textContent = `${target.name}が考えている`;
      let reply = null;
      try { reply = await generatePrivateReply({ ...state, people, playerName: 'あなた' }, target, text); }
      catch (e) {
        showThinking(false);
        say('接続エラー', 'AIに接続できていない。もう一度送信すれば再試行できる。');
        log('システム', '接続できていないため返答が返らなかった。再送信で再試行できる。');
        $('chatInput').value = text;
        return;
      }
      showThinking(false);
      if (state.chatTarget === target) { say(target.name, reply); log(target.name, reply); state.history.push(`${target.name}: ${reply}`); }
    } else if (state.phase === 'discussion' || state.phase === 'emergency') {
      showThinking(true);
      let statements;
      try {
        statements = await generateReplies({ ...state, people, playerName: 'あなた' }, text,
          state.phase === 'emergency' ? '緊急の鐘で全員が中央に集合し、緊急議論をしている' : '公民館で議論している');
      } catch (e) {
        showThinking(false);
        say('接続エラー', 'AIに接続できていない。もう一度送信すれば再試行できる。');
        log('システム', '接続できていないため反応が返らなかった。再送信で再試行できる。');
        $('chatInput').value = text;
        return;
      }
      showThinking(false);
      for (const st of statements) {
        const pp = people.find((q) => q.name === st.name && q.alive);
        if (!pp) continue;
        say(pp.name, st.text); log(pp.name, st.text);
        state.history.push(`${pp.name}: ${st.text}`);
        if (st.vote) state.votes[pp.name] = st.vote;
        if (st.belief) { pp.reflection = st.belief; remember(pp, `見立て: ${st.belief}`, 7); }
        observeAll(`${pp.name}の発言: ${st.text}`, 4, pp);
        await sleep(1400);
      }
    }
  } finally {
    state.chatBusy = false;
    refreshGuide();
  }
}
$('chatSend').onclick = sendChat;
$('chatInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendChat(); }
  e.stopPropagation();
});

// ---------- 近接個別チャット ----------
function nearestPerson() {
  return people.filter((p) => p.alive && !p.isPlayer && !p.hidden)
    .map((p) => ({ p, d: player.mesh.position.distanceTo(p.mesh.position) }))
    .sort((a, b) => a.d - b.d)[0];
}
function tryTalkNearby() {
  if (state.chatTarget || state.over || !player.alive) return;
  if (!['intro', 'morning', 'night'].includes(state.phase) || state.playerHidden) return;
  const near = nearestPerson();
  if (!near || near.d > 4.5) { say('会話', '近くに話せる人がいない。人に近づいてTキーで話しかけられる。'); return; }
  state.chatTarget = near.p;
  for (const k in keys) keys[k] = false;
  setChatInput(true, `${near.p.name}と会話中`);
  say(near.p.name, '……何か用か？');
  controls('');
  button('会話を終える', closePrivateChat);
  refreshGuide();
  $('chatInput').focus();
}
function closePrivateChat() {
  if (!state.chatTarget) return;
  state.chatTarget = null;
  setChatInput(false, '村の記録');
  controls('');
  if (state.phase === 'intro') { button('1日目の夜を迎える', startNight); }
  say('会話', '会話を終えた。');
  refreshGuide();
}

// ---------- 昼: 議論・投票 ----------
async function discussionRound() {
  state.phase = 'discussion'; setPhase(`${state.day}日目・昼の議論`);
  gatherAtHall(); hud();
  say('公民館', '住民が公民館前に集まってきた。議論を始める。下の入力欄から何回でも発言できる。');
  setChatInput(true, '公民館の議論');
  controls('');
  button('投票へ進む', () => { if (!state.chatBusy) votePhase(); });
  refreshGuide();
  if (state.discussionBusy) return;
  state.discussionBusy = true;
  showThinking(true);
  let statements;
  try {
    statements = await generateDiscussion({ ...state, people, playerName: 'あなた' });
  } catch (e) {
    showThinking(false);
    state.discussionBusy = false;
    say('接続エラー', 'AIに接続できていない。住民の発言を生成できなかった。「再試行」を押すか、発言を送って反応を試せる。');
    log('システム', '接続できていないため議論を生成できなかった。再試行できる。');
    controls('');
    button('議論の生成を再試行', () => { if (!state.discussionBusy) discussionRound(); });
    button('投票へ進む', () => { if (!state.chatBusy) votePhase(); });
    return;
  }
  showThinking(false);
  state.votes = {};
  for (const st of statements) {
    if (state.phase !== 'discussion') break;
    const pp = people.find((q) => q.name === st.name && q.alive);
    if (!pp) continue;
    say(pp.name, st.text); log(pp.name, st.text);
    state.history.push(`${pp.name}: ${st.text}`);
    if (st.vote) state.votes[pp.name] = st.vote;
    pp.suspicion = st.vote ? `${st.vote}を疑っている` : pp.suspicion;
    if (st.belief) { pp.reflection = st.belief; remember(pp, `見立て: ${st.belief}`, 7); }
    observeAll(`${pp.name}の発言: ${st.text}`, 4, pp);
    await sleep(2200);
  }
  state.discussionBusy = false;
  if (state.phase === 'discussion') say('公民館', '発言は自由だ。疑いが固まったら「投票へ進む」を押せ。');
}

function votePhase() {
  state.phase = 'vote'; setPhase(`${state.day}日目・投票`);
  setChatInput(false, '村の記録'); setRecordOpen(false); refreshGuide();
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
  observeAll(`${state.day}日目の投票: ${sorted.map(([n, c]) => `${n}に${c}票`).join('、') || '票なし'}`, 8);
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
  // 行動の判断は実AIが行う。最初の判断が返るまでは待機する（ルールベースの確率で決めない）
  p.waypoints = []; p.targetPos = null; p.hidden = false; p.mesh.visible = true;
  p.sleeping = false; p.sneaking = false; p.pace = 'normal';
  p.nightAction = 'wait'; p.huntTarget = null;
  if (p.role === 'seer') p.seerDoneNight = false;
  setLantern(p, true, false);
}

// 緊急の鐘: 全員が起きて中央へ集まる。人狼はその夜もう襲撃を続けにくい
function ringBell(ringer) {
  if (state.phase !== 'night' || state.bellRung || state.over) return false;
  state.bellRung = true;
  state.bellTimer = 6; // 集合にかかる時間。済んだら緊急議論へ（固まらない）
  bellLight.intensity = 26;
  const who = ringer.isPlayer ? 'あなた' : ringer.name;
  say('緊急の鐘', `${who}が鐘を鳴らした！ 村中に響き渡り、全員が起きて中央へ集まってくる。`);
  log('緊急の鐘', `${who}が鐘を鳴らした。全員が中央へ集まってくる。`);
  state.history.push(`${state.day}日目の夜、${who}が緊急の鐘を鳴らし、全員が中央に集合した。`);
  people.forEach((p, i) => {
    if (!p.alive) return;
    p.sleeping = false; p.sneaking = false; p.hidden = false; p.mesh.visible = true;
    if (p.isPlayer) { state.playerHidden = false; controls(''); }
    if (p.role === 'wolf') {
      // 人狼も人間の姿に戻って集合する（集合しない不整合を無くす）。その夜はもう襲撃できない
      setWolfForm(p, false);
      p.huntTarget = null; p.attackCd = Math.max(p.attackCd, 999);
    }
    setLantern(p, true, false);
    if (!p.isPlayer) {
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
  hud(); refreshGuide();
  return true;
}
// 集合が済んだら緊急議論: その場で発言でき、終えたら朝へ進む
function startEmergencyDiscussion() {
  if (state.phase !== 'night' || state.over) return;
  state.phase = 'emergency';
  $('nightTimer').style.display = 'none';
  setPhase(`${state.day}日目・緊急議論`);
  say('緊急議論', '全員が中央に集まった。今見たこと・聞いたことを話せ。発言は自由だ。');
  log('緊急の鐘', '全員が集合し、緊急議論が始まった。');
  setChatInput(true, '緊急議論');
  controls('');
  button('議論を終えて朝を迎える', () => { if (!state.chatBusy) { setChatInput(false, '村の記録'); dawn(); } });
  hud(); refreshGuide();
}
function startNight() {
  state.phase = 'night'; state.nightTimer = NIGHT_LENGTH; state.seerDone = false;
  state.deathsTonight = []; state.playerHidden = false; state.bellRung = false; bellLight.intensity = 0;
  state.guardTarget = null;
  setPhase(`${state.day}日目・夜`);
  $('nightTimer').style.display = 'block';
  scene.fog.density = 0.075; moon.intensity = 0.05; hemi.intensity = 0.045;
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
  setChatInput(false, '村の記録');
  setRecordOpen(false); // 夜は視界を空ける。記録はMキー／タブで開ける
  state.aiPaused = true; state.aiDecided = false; state.aiTickTimer = 12;
  hud(); refreshGuide();
  showThinking(true); $('thinkingText').textContent = '住民たちが今夜の行動を考えている';
  runAiTick('夜が始まった。各人の今夜の行動を決めること。');
}
// AI住民の判断は実AIが行う。夜開始時＋約12秒ごと＋異変時に、全AI分を1回呼び出しで決める。
// コードは物理・移動・判定の実行だけを担う。失敗時は夜を止めて明示し、再試行できる（劣化テンプレート禁止）。
let aiTickQueued = null;
function requestAiTick(situation) {
  if (state.phase !== 'night' || state.bellRung || state.over) return;
  if (state.aiBusy) { aiTickQueued = situation; return; }
  runAiTick(situation);
}
async function runAiTick(situation = '') {
  if (state.aiBusy || state.phase !== 'night' || state.bellRung || state.over) return;
  state.aiBusy = true;
  const nightDay = state.day;
  let actions;
  try {
    actions = await decideNightActions({ ...state, people, playerName: 'あなた' }, situation);
  } catch (e) {
    state.aiBusy = false;
    if (state.phase !== 'night' || state.over) return;
    state.aiPaused = true; // 判断できない間は夜を進めない
    showThinking(false);
    say('接続エラー', 'AIに接続できていないため、住民の行動を決められない。夜は止まっている。「再試行」を押してくれ。');
    log('システム', '接続できていないため住民の行動判断が止まった。再試行できる。');
    controls('');
    button('住民の判断を再試行', () => { controls(''); showThinking(true); runAiTick(situation); });
    refreshGuide();
    return;
  }
  state.aiBusy = false;
  if (state.phase !== 'night' || state.day !== nightDay || state.bellRung || state.over) return;
  applyAiActions(actions);
  state.aiDecided = true;
  state.aiPaused = false;
  state.aiTickTimer = 12;
  showThinking(false);
  controls('');
  refreshGuide();
  if (aiTickQueued) { const q = aiTickQueued; aiTickQueued = null; runAiTick(q); }
}
function applyAiActions(actions) {
  for (const a of actions) {
    const p = people.find((q) => q.name === a.name && q.alive && !q.isPlayer);
    if (!p || p.hidden) continue;
    const target = a.target ? people.find((q) => q.name === a.target && q.alive) : null;
    if (a.plan) { p.plan = a.plan; remember(p, `今夜の計画: ${a.plan}`, 6); }
    // 明かり・歩調・姿は実AIの判断どおりに実行する
    if (a.light === 'on' || a.light === 'off') setLantern(p, a.light === 'on');
    if (['sneak', 'normal', 'dash'].includes(a.pace)) { p.pace = a.pace; p.sneaking = a.pace === 'sneak'; }
    if (p.role === 'wolf' && (a.form === 'wolf' || a.form === 'human')) {
      setWolfForm(p, a.form === 'wolf');
      if (a.form === 'wolf') setLantern(p, false, false);
    }
    switch (a.action) {
      case 'home':
      case 'flee-home':
        p.nightAction = 'home'; p.waypoints = []; p.targetPos = frontOfHome(p, 0.9); break;
      case 'patrol': {
        const ang = Math.atan2(p.mesh.position.x, p.mesh.position.z) + 2.2;
        p.nightAction = 'patrol';
        p.waypoints = [new THREE.Vector3(Math.sin(ang) * 16, 0, Math.cos(ang) * 16), frontOfHome(p, 0.88)];
        p.targetPos = null; break;
      }
      case 'visit':
        if (!target) break;
        p.nightAction = 'visit';
        p.waypoints = [frontOfHome(target, 0.84), frontOfHome(p, 0.88)]; p.targetPos = null; break;
      case 'bell':
        if (p.role === 'wolf') break;
        p.nightAction = 'bell-run'; p.waypoints = []; p.targetPos = bellPos.clone(); break;
      case 'guard':
        if (p.role !== 'guard' || !target) break;
        state.guardTarget = target; p.nightAction = 'guard';
        p.waypoints = []; p.targetPos = frontOfHome(target, 0.8); break;
      case 'seer-home':
        if (p.role !== 'seer') break;
        if (target && target !== p && !p.seerDoneNight) p.seerTarget = target;
        p.nightAction = 'seer-home'; p.waypoints = []; p.targetPos = frontOfHome(p, 0.9); break;
      case 'hunt':
        if (p.role !== 'wolf') break;
        p.nightAction = 'hunt';
        if (target && target.role !== 'wolf') p.huntTarget = target;
        break;
      case 'wait':
        p.nightAction = 'wait'; p.waypoints = []; p.targetPos = null; break;
      default: break;
    }
  }
}

function nearestHouse() {
  return people.filter((p) => p.alive)
    .map((p) => ({ p, d: player.mesh.position.distanceTo(p.home) }))
    .sort((a, b) => a.d - b.d)[0];
}
function updatePrompt() {
  const el = $('prompt');
  if (!player.alive || state.over || state.chatTarget) { el.style.display = 'none'; return; }
  if (state.phase !== 'night') {
    if (['intro', 'morning'].includes(state.phase)) {
      const nearP = nearestPerson();
      if (nearP && nearP.d <= 4.5) {
        el.innerHTML = `<b>${nearP.p.name}</b>　<kbd>T</kbd>話しかける`;
        el.style.display = 'block'; return;
      }
    }
    el.style.display = 'none'; return;
  }
  if (state.playerHidden) {
    el.innerHTML = player.role === 'seer' && !state.seerDone
      ? '家に籠っている。占い道具で占う相手を選べ　<kbd>E</kbd>占わず外へ出る'
      : `家に籠っている（体力 ${Math.round(player.energy)}）　<kbd>E</kbd>起きて外へ出る`;
    el.style.display = 'block'; return;
  }
  if (!state.bellRung && player.mesh.position.distanceTo(bellPos) < 4.2) {
    el.innerHTML = '<b>緊急の鐘</b>　<kbd>E</kbd>鐘を鳴らして全員を集める';
    el.style.display = 'block'; return;
  }
  const near = nearestHouse();
  if (!near || near.d > 6.5) {
    const nearP = nearestPerson();
    if (nearP && nearP.d <= 4.5) {
      el.innerHTML = `<b>${nearP.p.name}</b>　<kbd>T</kbd>話しかける`;
      el.style.display = 'block'; return;
    }
    el.style.display = 'none'; return;
  }
  const who = near.p.isPlayer ? '自分の家' : `${near.p.name}の家`;
  let action = 'E: ドアを叩く';
  if (near.p.isPlayer) action = player.role === 'seer' && !state.seerDone ? 'E: 家に入って占い道具で占う' : 'E: 家に入って寝る';
  else if (player.role === 'guard') action = `E: ${near.p.name}を見張る`;
  else if (player.role === 'wolf' && near.p.hidden) action = 'E: ドアを破る';
  el.innerHTML = `<b>${who}</b>　${action.replace(/^E: /, '<kbd>E</kbd>')}`;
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
    const seen = near.p.hidden && !near.p.sleeping;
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
    state.lungeCd = LUNGE_CD;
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
function wolfAiUpdate(w, dt) {
  // 実行のみ: 襲撃先・姿・歩調・明かりは実AIの判断（applyAiActions）どおり。
  // ここでは移動の追跡と、届いた距離での襲撃判定だけを行う。
  if (state.bellRung) return;
  w.attackCd = Math.max(0, w.attackCd - dt);
  const t = w.huntTarget;
  if (!t || !t.alive || t.hidden || w.nightAction !== 'hunt') return;
  w.targetPos = t.mesh.position.clone();
  if (w.wolfForm && w.mesh.position.distanceTo(t.mesh.position) < 1.55 && w.attackCd <= 0) {
    recordWitnesses(w, t, '襲いかかる');
    if (guardProtects(t)) {
      say('夜', '護衛が襲撃を防いだ！ 人狼は闇に消えた。');
      log('夜の出来事', '何者かが襲われたが、護衛に阻まれたらしい。');
      state.history.push(`${state.day}日目の夜: 襲撃があったが護衛に防がれた。`);
      w.attackCd = 16; w.huntTarget = null;
      requestAiTick('襲撃が護衛に防がれた。次にどうするか決めること。');
    } else {
      kill(t, '人狼に襲われた');
      if (t.isPlayer) { say('襲撃', '人狼に捕まった……。'); hud(); }
      w.attackCd = 18; w.huntTarget = null;
      const win = checkWin(); if (win) { endGame(win); return; }
      requestAiTick('襲撃が成功した。次にどうするか決めること。');
    }
  }
}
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
    player.attackCd = ATTACK_CD;
  } else {
    kill(victim, '人狼に襲われた');
    say('襲撃', `${victim.name}を襲った。悲鳴が響いた。次の標的を探すか、身を隠せ。`);
    player.attackCd = ATTACK_CD;
    const w = checkWin(); if (w) endGame(w);
  }
}

function nightUpdate(dt) {
  if (state.aiPaused && !state.bellRung) return; // 住民の判断待ち・接続失敗中は夜を進めない
  if (!state.bellRung && state.aiDecided) {
    state.aiTickTimer -= dt;
    if (state.aiTickTimer <= 0 && !state.aiBusy) runAiTick('時間が経った。各自の次の行動を決めること。');
  }
  if (state.bellRung) {
    state.bellTimer -= dt;
    if (state.bellTimer <= 0 && !state.over) { startEmergencyDiscussion(); return; }
  }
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
  // 詰まり検知: 移動目標があるのに進めていない住民は、判断層に再計画を要求する
  if (!state.bellRung && state.aiDecided && !state.aiBusy) {
    for (const p of people) {
      if (p.isPlayer || !p.alive || p.hidden || !p.targetPos) { p.stuckTimer = 0; p.stuckPos = null; continue; }
      if (!p.stuckPos) { p.stuckPos = p.mesh.position.clone(); p.stuckTimer = 0; continue; }
      p.stuckTimer += dt;
      if (p.stuckTimer >= 4) {
        const moved = p.mesh.position.distanceTo(p.stuckPos);
        const remain = p.mesh.position.distanceTo(p.targetPos);
        p.stuckPos = p.mesh.position.clone(); p.stuckTimer = 0;
        if (moved < 0.5 && remain > 2.5) {
          p.targetPos = null; p.waypoints = [];
          requestAiTick(`${p.name}が移動の途中で進めなくなった。別の行動を決めること。`);
          break;
        }
      }
    }
  }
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
  setChatInput(false, '村の記録');
  button('公民館で議論を始める', discussionRound);
  hud(); refreshGuide();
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
  button('村を歩いてみる', () => { say('村', 'WASDで歩ける。近くの人にはTキーで話しかけられる。準備ができたら夜を迎えよう。'); controls(''); button('1日目の夜を迎える', startNight); });
  refreshGuide();
}
showRoleCard();

// QA用フック
window.__WEREWOLF__ = { people, player, state, setRecordOpen, refreshAbilities, abilityDefs, drawMinimap, remember, discussionRound, startNight, dawn, showRoleCard, intro, setLantern, sightRadius, noiseRadiusOf, noiseUpdate, onAction, assignNightBehavior, npcNightTransitions, ringBell, bellPos, NIGHT_LENGTH, setWolfForm, startEmergencyDiscussion, tryTalkNearby, sendChat, refreshGuide, getCam: () => ({ camYaw, camPitch }) };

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
  updateVitals();
  updateAbilities();
  minimapTimer -= dt;
  if (minimapTimer <= 0) { minimapTimer = 0.12; drawMinimap(); }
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
          ? 'radial-gradient(ellipse at center, transparent 9%, rgba(0,0,0,.82) 30%, rgba(0,0,0,.995) 52%)'
          : 'radial-gradient(ellipse at center, rgba(0,0,0,.94) 4%, rgba(0,0,0,1) 30%)';
  } else {
    vig.style.background = 'radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.55) 100%)';
  }
  camera.position.copy(eye);
  camera.lookAt(eye.clone().add(fwd));
  // 一人称の手元明かり（自分の体は描かないので光源を目元に置く）
  eyeLight.position.copy(eye).addScaledVector(fwd, 0.6);
  eyeLight.intensity = state.phase === 'night' && player.lanternOn && !player.sleeping ? 7 : 0;
  renderer.render(scene, camera);
}
animate();
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
