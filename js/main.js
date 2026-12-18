import * as THREE from 'three';
import { generateDiscussion, generateReplies, generateDiscussionContinuation, generatePrivateReply, decideNightActions, generateReflections } from './ai.js';
import { sound, loadAudioSettings, saveAudioSettings } from './audio.js';
import { loadAllBlenderAssets, extractRigFromScene, tintCharacterMaterials, buildInstancedTrees } from './assets.js';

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
  goal: null, innerThought: '', visualLog: [], captures: [], captureCd: 0, visualTimer: Math.random(),
  insideHouse: null, houseLight: false, windowBroken: false, doorOpen: false, doorHp: 5, doorBroken: false, knockResponse: 'ignore',
  pace: 'normal', huntTarget: null, seerTarget: null, seerDoneNight: false, morningReflection: '',
  goalTarget: null, reflexUntil: 0, lastSeenKeys: {}, trust: {}, trustCd: {},
}));
const player = people[0];
for (const p of people) for (const q of people) if (p !== q) p.trust[q.name] = 50;

const NIGHT_LENGTH = 40; // ユーザー仕様（2026-12-14）: 夜は40秒
const LUNGE_CD = 0.9;   // 引っ掻きのクールダウン（秒）
const ATTACK_CD = 14;   // プレイヤー人狼の襲撃クールダウン（秒）
const state = {
  day: 1, phase: 'card', history: [], playerSaid: '', votes: {},
  nightTimer: 0, guardTarget: null, seerDone: false,
  ammo: 2, over: false, discussionBusy: false,
  deathsTonight: [], playerHidden: false,
  lungeCd: 0, startedAt: 0, bellRung: false, bellTimer: 0, chatTarget: null, chatBusy: false,
  aiPaused: false, aiTickTimer: 0, aiBusy: false, aiDecided: false, aiFailed: false,
  recordOpen: false, unread: 0, bellRopeCut: false, struggle: null, reflectionBusy: false,
  doorChat: null, lastSoundAt: -99, lastSuspiciousAt: -99, pendingKnocks: [],
};

// ---------- Three.js ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
// リアリズム向上（2026-12-18）: ACESトーンマッピングで光の階調を写実寄りに、影は柔らかく
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('game').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1322);
scene.fog = new THREE.FogExp2(0x141c30, 0.016);
// 空は単色でなくグラデーション（天頂→地平線）。霧の色は地平線色に合わせる
const skyUniforms = {
  topColor: { value: new THREE.Color(0x2a3854) },
  horizonColor: { value: new THREE.Color(0x8a7460) },
};
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(180, 24, 12),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 topColor; uniform vec3 horizonColor; varying vec3 vPos;'
      + 'void main(){ float h = clamp(normalize(vPos).y, 0.0, 1.0);'
      + ' vec3 c = mix(horizonColor, topColor, pow(h, 0.35)); gl_FragColor = vec4(c, 1.0);'
      + '\n#include <tonemapping_fragment>'
      + '\n#include <colorspace_fragment>'
      + '\n}',
  }));
scene.add(skyDome);
const SKY = {
  dusk: [0x2a3854, 0x8a7460],
  night: [0x02040a, 0x0b1220],
  dawn: [0x3a4c72, 0xb08e6c],
  day: [0x3d6cae, 0xcfb490],
};
let skyState = { top: SKY.dusk[0], horizon: SKY.dusk[1] };
function setSky(topHex, horizonHex) {
  skyState = { top: topHex, horizon: horizonHex };
  skyUniforms.topColor.value.set(topHex);
  skyUniforms.horizonColor.value.set(horizonHex);
  scene.fog.color.set(horizonHex);
  scene.background.set(horizonHex);
}
function setSkyPreset(name) { setSky(SKY[name][0], SKY[name][1]); try { moonMesh.visible = name !== 'day'; } catch { /* 初期化前 */ } }
function setSkyLerp(aName, bName, t) {
  const top = new THREE.Color(SKY[aName][0]).lerp(new THREE.Color(SKY[bName][0]), t);
  const hor = new THREE.Color(SKY[aName][1]).lerp(new THREE.Color(SKY[bName][1]), t);
  setSky(top.getHex(), hor.getHex());
}
setSkyPreset('dusk');
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 300);
const eyeLight = new THREE.PointLight(0xffbe5a, 0, 8.5, 2.1); scene.add(eyeLight);

const hemi = new THREE.HemisphereLight(0x9db4d8, 0x4a4034, 0.9);
scene.add(hemi);
const moon = new THREE.DirectionalLight(0xffe3c0, 1.15);
moon.position.set(-30, 45, -20);
moon.castShadow = true;
moon.shadow.camera.left = -55; moon.shadow.camera.right = 55;
moon.shadow.camera.top = 55; moon.shadow.camera.bottom = -55;
moon.shadow.bias = -0.0004;
moon.shadow.normalBias = 0.03;
moon.shadow.mapSize.set(2048, 2048);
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
let plaza = new THREE.Mesh(new THREE.CircleGeometry(13, 36), new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 1 }));
plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.02; plaza.receiveShadow = true; scene.add(plaza);
// 家へ続く小道
const villagePaths = [];
people.forEach((p, i) => {
  const ang = (i / people.length) * Math.PI * 2 + 0.35;
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 24), new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 1 }));
  path.rotation.x = -Math.PI / 2; path.rotation.z = -ang;
  path.position.set(Math.sin(ang) * 19, 0.015, Math.cos(ang) * 19);
  path.receiveShadow = true; scene.add(path);
  villagePaths.push(path);
});

function box(w, h, d, color, x, y, z, ry = 0, tex = null, parent = scene) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial(tex ? { color, map: tex, roughness: 0.92 } : { color, roughness: 0.9 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function roof(w, h, d, color, x, y, z, ry = 0, parent = scene) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h, 4), new THREE.MeshStandardMaterial({ color, map: roofTex, roughness: 0.95 }));
  m.position.set(x, y, z); m.rotation.y = ry + Math.PI / 4; m.castShadow = true; parent.add(m); return m;
}
const streetLamps = [];
let streetLampsOn = true;
function lamp(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  scene.add(group);
  const post = box(0.14, 3.4, 0.14, 0x2a2a30, 0, 1.7, 0, 0, null, group);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffd97a }));
  bulb.position.set(0, 3.55, 0); group.add(bulb);
  const l = new THREE.PointLight(0xffc46b, 14, 17, 1.8); l.position.set(0, 3.6, 0); group.add(l);
  streetLamps.push({ group, fallbackPost: post, bulb, light: l });
}
function setStreetLamps(on) {
  streetLampsOn = on;
  for (const item of streetLamps) {
    item.light.intensity = on ? 14 : 0;
    if (item.bulb && item.bulb.material) {
      item.bulb.material.color.set(on ? 0xffd97a : 0x2c2c30);
      if (item.bulb.material.emissive) {
        item.bulb.material.emissive.set(on ? 0xffc860 : 0x000000);
        item.bulb.material.emissiveIntensity = on ? 1.5 : 0;
      }
    }
  }
}

// 公民館（中央）
const hallPos = new THREE.Vector3(0, 0, -16);
const hallGroup = new THREE.Group();
hallGroup.position.copy(hallPos);
scene.add(hallGroup);
box(14, 5.5, 9, 0xb59a78, 0, 2.75, 0, 0, woodTex, hallGroup);
roof(15, 3.6, 10, 0x4a3230, 0, 7.3, 0, 0, hallGroup);
box(2.2, 3.4, 0.3, 0x3a2a1c, 0, 1.7, 4.6, 0, null, hallGroup);
for (const dx of [-4.5, 4.5]) {
  const win = box(2.4, 1.8, 0.15, 0xffd97a, dx, 3.1, 4.55, 0, null, hallGroup);
  win.material = new THREE.MeshBasicMaterial({ color: 0xffca6b });
}
lamp(-8, -9); lamp(8, -9); lamp(-8, 6); lamp(8, 6); lamp(-11, 11); lamp(11, 11);

// 緊急の鐘（中央広場）。鳴らすと全員が起きて集まる
const bellPos = new THREE.Vector3(0, 0, 1);
const bellGroup = new THREE.Group();
bellGroup.position.copy(bellPos);
scene.add(bellGroup);
const bellFallbackGroup = new THREE.Group();
bellGroup.add(bellFallbackGroup);
box(0.28, 4.6, 0.28, 0x4a3626, -1.1, 2.3, 0, 0, null, bellFallbackGroup);
box(0.28, 4.6, 0.28, 0x4a3626, 1.1, 2.3, 0, 0, null, bellFallbackGroup);
box(3.0, 0.3, 0.4, 0x4a3626, 0, 4.6, 0, 0, null, bellFallbackGroup);
roof(3.6, 1.2, 1.6, 0x3e2f2c, 0, 5.4, 0, 0, bellFallbackGroup);
const bellMesh = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.25, 18), new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.35, metalness: 0.65 }));
bellMesh.position.set(0, 3.7, 0); bellMesh.castShadow = true; bellFallbackGroup.add(bellMesh);
const bellLight = new THREE.PointLight(0xffd97a, 0, 20, 1.8); bellLight.position.set(0, 4, 0); bellGroup.add(bellLight);
// 鐘の縄。人狼が切ると鳴らせなくなり、切れた縄が地面に落ちて近づくと視認できる
let bellRope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0xb59a68, roughness: 1 }));
bellRope.position.set(0.55, 2.4, 0); bellRope.castShadow = true; bellGroup.add(bellRope);
let bellRopeCutMesh = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 20), new THREE.MeshStandardMaterial({ color: 0x8a7448, roughness: 1 }));
bellRopeCutMesh.rotation.x = Math.PI / 2; bellRopeCutMesh.position.set(0.7, 0.07, 0.4);
bellRopeCutMesh.visible = false; bellGroup.add(bellRopeCutMesh);
function setBellRopeCut(on) {
  state.bellRopeCut = on;
  if (bellRope) bellRope.visible = !on;
  if (bellRopeCutMesh) bellRopeCutMesh.visible = on;
}

// 家々（住民ごと）。内装つき: 部屋・ベッド・照明スイッチ・ドア・窓。
// ローカル座標: a=横（u方向）、b=中央向き（v方向）。ドアは b=+2.3 の壁、窓は a=+2.7 の壁。
const occluders = [];
function houseLocal(owner, pos) {
  const dx = pos.x - owner.home.x, dz = pos.z - owner.home.z;
  return { a: dx * owner.houseU.x + dz * owner.houseU.z, b: dx * owner.houseV.x + dz * owner.houseV.z };
}
function houseWorld(owner, a, b, y = 0) {
  return new THREE.Vector3(
    owner.home.x + owner.houseU.x * a + owner.houseV.x * b, y,
    owner.home.z + owner.houseU.z * a + owner.houseV.z * b);
}
const houseColors = [0x8a7057, 0x77624e, 0x93765c, 0x6d5a48, 0x857055, 0x7d6852, 0x8f7460, 0x715f4c, 0x7a6650];
people.forEach((p, i) => {
  const ang = (i / people.length) * Math.PI * 2 + 0.35;
  const r = 30 + (i % 2) * 5;
  const x = Math.sin(ang) * r, z = Math.cos(ang) * r;
  p.home = new THREE.Vector3(x, 0, z);
  p.houseV = new THREE.Vector3(-Math.sin(ang), 0, -Math.cos(ang)); // 中央向き
  p.houseU = new THREE.Vector3(-Math.cos(ang), 0, Math.sin(ang)); // 家グループのローカル+Xと一致させる（鏡像だとベッド・占い机・窓の判定が左右逆になる）
  const ry = Math.atan2(p.houseV.x, p.houseV.z);
  const g = new THREE.Group();
  g.position.copy(p.home); g.rotation.y = ry; scene.add(g);
  p.houseGroup = g;
  const fallbackG = new THREE.Group();
  g.add(fallbackG);
  p.houseFallbackGroup = fallbackG;
  p.houseOccluders = [];
  const wallMat = new THREE.MeshStandardMaterial({ color: houseColors[i], map: plasterTex, roughness: 0.92 });
  const innerMat = new THREE.MeshStandardMaterial({ color: 0x9a8468, map: woodTex, roughness: 0.95 });
  const addBox = (w, h, d, mat, lx, ly, lz, occlude = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(lx, ly, lz); m.castShadow = true; m.receiveShadow = true; fallbackG.add(m);
    if (occlude) { occluders.push(m); p.houseOccluders.push(m); }
    return m;
  };
  // 床
  const floor = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.12, 4.6), new THREE.MeshStandardMaterial({ map: woodTex, color: 0x8a7050, roughness: 1 }));
  floor.position.y = 0.06; floor.receiveShadow = true; fallbackG.add(floor);
  // 壁（ドア開口 b=+2.3 |a|<0.55、窓開口 a=+2.7 |b|<0.55 高さ1.2〜2.2）
  addBox(5.4, 3.6, 0.24, wallMat, 0, 1.8, -2.3);                    // 奥壁
  addBox(2.15, 3.6, 0.24, wallMat, -1.625, 1.8, 2.3);              // 前壁左
  addBox(2.15, 3.6, 0.24, wallMat, 1.625, 1.8, 2.3);               // 前壁右
  addBox(1.1, 1.3, 0.24, wallMat, 0, 2.95, 2.3);                   // ドア上
  addBox(0.24, 3.6, 4.6, wallMat, -2.7, 1.8, 0);                   // 左壁
  addBox(0.24, 3.6, 1.75, wallMat, 2.7, 1.8, -1.425);              // 右壁奥
  addBox(0.24, 3.6, 1.75, wallMat, 2.7, 1.8, 1.425);               // 右壁前
  addBox(0.24, 1.2, 1.1, wallMat, 2.7, 0.6, 0);                    // 窓下
  addBox(0.24, 1.4, 1.1, wallMat, 2.7, 2.9, 0);                    // 窓上
  roof(6.2, 2.6, 5.4, 0x3e2f2c, 0, 4.9, 0, 0, fallbackG);
  // ドア（開閉アニメーション）
  const doorPivot = new THREE.Group(); doorPivot.position.set(-0.55, 0, 2.3); fallbackG.add(doorPivot);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.3, 0.12), new THREE.MeshStandardMaterial({ map: woodTex, color: 0x5a4230, roughness: 0.9 }));
  door.position.set(0.55, 1.15, 0); door.castShadow = true; doorPivot.add(door); occluders.push(door); p.houseOccluders.push(door);
  p.doorPivot = doorPivot;
  // 窓ガラス（割れると証拠として残る）
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 1.1),
    new THREE.MeshStandardMaterial({ color: 0xffca6b, emissive: 0xffb84e, emissiveIntensity: 0.9, transparent: true, opacity: 0.85 }));
  win.position.set(2.7, 1.7, 0); fallbackG.add(win); occluders.push(win); p.houseOccluders.push(win);
  p.windowMesh = win;
  const shards = new THREE.Group();
  for (let k = 0; k < 7; k++) {
    const sh = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 4), new THREE.MeshStandardMaterial({ color: 0xcfe4ee, roughness: 0.2, transparent: true, opacity: 0.8 }));
    sh.position.set(2.55 + Math.random() * 0.5, 0.1, -0.45 + Math.random() * 0.9);
    sh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    shards.add(sh);
  }
  shards.visible = false; fallbackG.add(shards); p.windowShards = shards;
  // 内装: ベッド・机（占い道具）・照明スイッチ・室内灯
  const bed = addBox(1.1, 0.45, 2.2, innerMat, -1.9, 0.35, -1.0, false);
  addBox(1.0, 0.18, 2.0, new THREE.MeshStandardMaterial({ color: 0x7a8aa8, roughness: 1 }), -1.9, 0.62, -1.0, false);
  addBox(0.8, 0.16, 0.5, new THREE.MeshStandardMaterial({ color: 0xf2ecdc, roughness: 1 }), -1.9, 0.66, -1.75, false);
  addBox(1.6, 0.12, 0.9, innerMat, 1.5, 0.78, -1.7, false);
  addBox(0.12, 0.78, 0.12, innerMat, 0.85, 0.39, -2.0, false);
  addBox(0.12, 0.78, 0.12, innerMat, 2.15, 0.39, -2.0, false);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0x8a6ae8, emissive: 0x4a2a9a, emissiveIntensity: 0.7, roughness: 0.25 }));
  orb.position.set(1.5, 1.08, -1.7); fallbackG.add(orb);
  const sw = addBox(0.22, 0.3, 0.08, new THREE.MeshStandardMaterial({ color: 0xf2ecdc, roughness: 0.6 }), 0.85, 1.5, 2.12, false);
  p.bedLocal = { a: -1.9, b: -1.0 };
  p.tableLocal = { a: 1.5, b: -1.7 };
  p.switchLocal = { a: 0.85, b: 2.0 };
  const roomLight = new THREE.PointLight(0xffc46b, 0, 9, 1.7);
  roomLight.position.set(0, 2.9, 0); g.add(roomLight);
  p.roomLight = roomLight;
  lamp(x - Math.sin(ang) * 4.2, z - Math.cos(ang) * 4.2);
});
function setHouseLight(owner, on, silent = false) {
  const changed = owner.houseLight !== on;
  owner.houseLight = on;
  if (owner.windowMesh && !owner.windowBroken) {
    owner.windowMesh.material.emissiveIntensity = on ? 1.1 : 0.02;
    owner.windowMesh.material.color.set(on ? 0xffca6b : 0x2a3444);
    owner.windowMesh.material.opacity = on ? 0.9 : 0.55;
  }
  if (owner.roomLight) owner.roomLight.intensity = on ? 9 : 0;
  if (!silent && changed && state.phase === 'night' && (owner === player.insideHouse || player.mesh.position.distanceTo(owner.home) < 16)) {
    sound.playSwitch(on);
  }
}
function setWindowBroken(owner, on) {
  owner.windowBroken = on;
  if (owner.windowMesh) owner.windowMesh.visible = !on;
  if (owner.windowShards) owner.windowShards.visible = on;
}
function setDoorOpen(owner, on, silent = false) {
  const changed = owner.doorOpen !== on;
  owner.doorOpen = on;
  if (owner.doorPivot) owner.doorPivot.rotation.y = on ? -1.85 : 0;
  if (!silent && changed && state.phase === 'night') sound.playDoor(on, doorFront(owner, 0.5));
}

// 木
const treeFallbackGroup = new THREE.Group();
scene.add(treeFallbackGroup);
const treePlacements = [];
for (let i = 0; i < 90; i++) {
  const ang = Math.random() * Math.PI * 2, r = 44 + Math.random() * 26;
  const x = Math.sin(ang) * r, z = Math.cos(ang) * r;
  treePlacements.push({ x, z, ry: Math.random() * Math.PI * 2, scale: 0.88 + Math.random() * 0.4, kind: i % 3 === 0 ? 'oak' : 'pine' });
  box(0.35, 2.4, 0.35, 0x3a2c20, x, 1.2, z, 0, null, treeFallbackGroup);
  const c = new THREE.Mesh(new THREE.ConeGeometry(1.7 + Math.random(), 4.6, 8), new THREE.MeshStandardMaterial({ color: 0x1e3324, roughness: 1 }));
  c.position.set(x, 4.4, z); c.castShadow = true; treeFallbackGroup.add(c);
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
  const fallbackBody = new THREE.Group();
  g.add(fallbackBody);
  const dark = new THREE.Color(p.color).multiplyScalar(0.55).getHex();
  // 胴
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.44, 0.92, 14), new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.8 }));
  torso.position.y = 1.38; torso.castShadow = true; fallbackBody.add(torso);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0x33241a, roughness: 0.9 }));
  belt.position.y = 0.96; fallbackBody.add(belt);
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.8 }));
  shoulders.scale.set(1.25, 0.62, 0.85); shoulders.position.y = 1.8; shoulders.castShadow = true; fallbackBody.add(shoulders);
  // 頭
  const headG = new THREE.Group(); headG.position.y = 2.12; fallbackBody.add(headG);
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
    const sh = new THREE.Group(); sh.position.set(side * 0.5, 1.78, 0); fallbackBody.add(sh);
    const upper = limb(0.13, 0.42, p.color); upper.position.y = -0.3; sh.add(upper);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.7 }));
    hand.position.y = -0.66; hand.castShadow = true; sh.add(hand);
    sh.rotation.z = side * 0.12;
    arms.push(sh);
  }
  // 脚（股関節ピボット）
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.2, 0.94, 0); fallbackBody.add(hip);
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
  tail.rotation.x = -2.2; tail.position.set(0, 1.05, -0.5); tail.visible = false; fallbackBody.add(tail);
  const claws = [];
  for (const arm of arms) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), new THREE.MeshStandardMaterial({ color: 0xd8d8e0 }));
    claw.rotation.x = Math.PI; claw.position.set(0, -0.85, 0.05); claw.visible = false; arm.add(claw); claws.push(claw);
  }
  wolfParts.userData = { ...wolfParts.userData, snout, tail, claws };
  fallbackBody.add(wolfParts);
  // 名札（プレイヤー本人には付けない）
  let label = null;
  if (!p.isPlayer) {
    label = nameSprite(p.name);
    label.position.y = 2.85; g.add(label);
  }
  g.userData = { torso, headG, arms, legs, wolfParts, label, shoulders, shouldersBaseY: 1.8, lantern, flame, lanternLight, fallbackBody };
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

// 狼形態は個人特定できない: 名札・色・装備を消し、目撃記録でも「正体不明の狼」になる。
// 相方の人狼（observer が wolf）だけは正体が分かる。
function isAnonWolf(p, observer = null) {
  return p.role === 'wolf' && p.wolfForm && !(observer && observer.role === 'wolf');
}
function seenName(p, observer = null) {
  if (isAnonWolf(p, observer)) return '正体不明の狼';
  return p.isPlayer ? '旅人' : p.name;
}
function setWolfForm(p, on) {
  p.wolfForm = on;
  const u = p.mesh.userData;
  if (u.label) u.label.visible = !on && p.alive && state.phase !== 'night';
  if (u.lantern) u.lantern.visible = !on && state.phase === 'night' && p.alive;
  if (u.humanRig && u.wolfRig) {
    u.humanRig.root.visible = !on;
    u.wolfRig.root.visible = on;
    const active = on ? u.wolfRig : u.humanRig;
    u.torso = active.torso;
    u.shoulders = active.shoulders;
    u.shouldersBaseY = active.shouldersBaseY;
    u.headG = active.headG;
    u.arms = active.arms;
    u.legs = active.legs;
    u.torso.rotation.x = on ? 0.16 : 0;
    return;
  }
  const w = u.wolfParts.userData;
  Object.values(w).forEach((v) => {
    if (Array.isArray(v)) v.forEach((m) => { m.visible = on; });
    else if (v && v.isMesh) v.visible = on;
  });
  // 箱組みフォールバックでも服・髪の色で個人特定できないよう、狼形態は全員同じ暗灰色にする
  u.fallbackBody.traverse((c) => {
    if (!c.isMesh || !c.material || !c.material.color) return;
    if (c.material.userData.origColor == null) c.material.userData.origColor = c.material.color.getHex();
    c.material.color.setHex(on ? 0x35353f : c.material.userData.origColor);
  });
  u.torso.rotation.x = on ? 0.16 : 0;
}

// ---------- Blender GLB アセット読み込み（失敗時は箱組みフォールバックを維持） ----------
const CHAR_ARCHETYPE = {
  'あなた': 'char_male_slim',
  'ゲンゾウ': 'char_male_sturdy',
  'ミサキ': 'char_female_slim',
  'タクミ': 'char_male_sturdy',
  'ユキエ': 'char_female_dress',
  'ソウタ': 'char_male_slim',
  'カエデ': 'char_female_dress',
  'ジン': 'char_male_sturdy',
  'ハナ': 'char_female_slim',
};
const assetsReady = (async () => {
  try {
    const { assets, textures } = await loadAllBlenderAssets();
    // 地面・小道テクスチャ強化
    if (textures.grass_albedo) {
      textures.grass_albedo.repeat.set(28, 28);
      ground.material.map = textures.grass_albedo;
      if (textures.grass_normal) { textures.grass_normal.repeat.set(28, 28); ground.material.normalMap = textures.grass_normal; }
      if (textures.grass_roughness) { textures.grass_roughness.repeat.set(28, 28); ground.material.roughnessMap = textures.grass_roughness; }
      ground.material.needsUpdate = true;
    }
    if (textures.dirt_albedo) {
      textures.dirt_albedo.repeat.set(2, 12);
      for (const vp of villagePaths) {
        vp.material.map = textures.dirt_albedo;
        if (textures.dirt_normal) { textures.dirt_normal.repeat.set(2, 12); vp.material.normalMap = textures.dirt_normal; }
        if (textures.dirt_roughness) { textures.dirt_roughness.repeat.set(2, 12); vp.material.roughnessMap = textures.dirt_roughness; }
        vp.material.needsUpdate = true;
      }
    }
    // 広場
    if (assets.plaza) {
      scene.remove(plaza);
      plaza = assets.plaza.clone(true);
      scene.add(plaza);
    }
    // 公民館
    if (assets.town_hall) {
      hallGroup.clear();
      hallGroup.add(assets.town_hall.clone(true));
    }
    // 緊急の鐘
    if (assets.emergency_bell) {
      const bellModel = assets.emergency_bell.clone(true);
      const rIntact = bellModel.getObjectByName('Bell_Rope');
      const rCut = bellModel.getObjectByName('Bell_RopeCut');
      bellGroup.remove(bellFallbackGroup);
      if (bellRope && bellRope.parent === bellGroup) bellGroup.remove(bellRope);
      if (bellRopeCutMesh && bellRopeCutMesh.parent === bellGroup) bellGroup.remove(bellRopeCutMesh);
      bellGroup.add(bellModel);
      if (rIntact) bellRope = rIntact;
      if (rCut) bellRopeCutMesh = rCut;
      setBellRopeCut(state.bellRopeCut);
    }
    // 街灯
    if (assets.street_lamp) {
      for (const item of streetLamps) {
        const lm = assets.street_lamp.clone(true);
        const bulbObj = lm.getObjectByName('Lamp_Bulb');
        if (bulbObj && bulbObj.material) bulbObj.material = bulbObj.material.clone();
        item.group.remove(item.fallbackPost);
        item.group.remove(item.bulb);
        item.group.add(lm);
        if (bulbObj) item.bulb = bulbObj;
      }
      setStreetLamps(streetLampsOn);
    }
    // 木（InstancedMesh）
    if (assets.tree_pine || assets.tree_oak) {
      scene.remove(treeFallbackGroup);
      scene.add(buildInstancedTrees(assets.tree_pine, assets.tree_oak, treePlacements));
    }
    // 家々（内装・ドア・窓・壁オクルージョンを維持）
    if (assets.house) {
      people.forEach((p, i) => {
        const hRoot = assets.house.clone(true);
        const wallsNode = hRoot.getObjectByName('House_Walls');
        const doorPivotNode = hRoot.getObjectByName('House_DoorPivot');
        const doorNode = hRoot.getObjectByName('House_Door');
        const winNode = hRoot.getObjectByName('House_WindowGlass');
        const shardsNode = hRoot.getObjectByName('House_WindowShards');
        if (!wallsNode || !doorPivotNode || !winNode) return;
        // 壁の漆喰のみ個別色味でティント
        const houseTint = new THREE.Color(houseColors[i]).lerp(new THREE.Color(0xffffff), 0.42);
        wallsNode.traverse((c) => {
          if (!c.isMesh) return;
          const mats = Array.isArray(c.material) ? c.material : [c.material];
          const next = mats.map((m) => {
            if (m && m.name && m.name.includes('Mat_Plaster')) {
              const cm = m.clone(); cm.color.copy(houseTint); return cm;
            }
            return m;
          });
          c.material = Array.isArray(c.material) ? next : next[0];
        });
        // 窓ガラスは家ごとに独立マテリアル
        let winMesh = winNode.isMesh ? winNode : null;
        if (!winMesh) winNode.traverse((c) => { if (!winMesh && c.isMesh) winMesh = c; });
        if (winMesh && winMesh.material) {
          winMesh.material = winMesh.material.clone();
          winMesh.material.transparent = true;
        }
        // 旧フォールバックを除去・オクルージョン更新
        p.houseGroup.remove(p.houseFallbackGroup);
        for (const oldM of p.houseOccluders) {
          const idx = occluders.indexOf(oldM);
          if (idx >= 0) occluders.splice(idx, 1);
        }
        p.houseOccluders = [];
        const pushOcc = (node) => {
          if (!node) return;
          node.traverse((c) => { if (c.isMesh) { occluders.push(c); p.houseOccluders.push(c); } });
        };
        pushOcc(wallsNode); pushOcc(doorNode || doorPivotNode); pushOcc(winMesh);
        p.houseGroup.add(hRoot);
        p.doorPivot = doorPivotNode;
        p.windowMesh = winMesh || winNode;
        if (shardsNode) p.windowShards = shardsNode;
        // 現在のドア・窓・照明状態を再反映
        setHouseLight(p, p.houseLight, true);
        setWindowBroken(p, p.windowBroken);
        setDoorOpen(p, p.doorOpen, true);
        if (p.doorBroken && p.doorPivot) p.doorPivot.rotation.z = 0.5;
      });
    }
    // 人物・狼
    for (const p of people) {
      const arch = CHAR_ARCHETYPE[p.name] || 'char_male_slim';
      const charSrc = assets[arch] || assets.char_male_slim;
      if (!charSrc) continue;
      const humanRig = extractRigFromScene(charSrc);
      if (!humanRig) continue;
      tintCharacterMaterials(humanRig.root, p.color, p.hair);
      const wolfRig = assets.werewolf ? extractRigFromScene(assets.werewolf) : null;
      const u = p.mesh.userData;
      humanRig.arms[0].add(u.lantern);
      u.lantern.position.set(0, -0.78, 0.16);
      p.mesh.remove(u.fallbackBody);
      p.mesh.add(humanRig.root);
      u.humanRig = humanRig;
      if (wolfRig) {
        p.mesh.add(wolfRig.root);
        u.wolfRig = wolfRig;
      }
      setWolfForm(p, !!p.wolfForm);
    }
    // 村の小物（井戸・ベンチ・樽・木箱・薪・柵）
    const propsGroup = new THREE.Group();
    propsGroup.name = 'VillageProps';
    scene.add(propsGroup);
    const placeProp = (src, x, z, ry = 0, s = 1) => {
      if (!src) return;
      const m = src.clone(true);
      m.position.set(x, 0, z); m.rotation.y = ry; m.scale.setScalar(s);
      propsGroup.add(m);
    };
    placeProp(assets.well, -9.2, 1.8, 0.4);
    placeProp(assets.bench, -4.8, -10.6, 0);
    placeProp(assets.bench, 4.8, -10.6, 0);
    placeProp(assets.barrel, -7.8, -13.2, 0.2);
    placeProp(assets.barrel, -8.5, -12.6, 0.8);
    placeProp(assets.crate, 7.9, -13.2, -0.15);
    placeProp(assets.crate, 8.6, -12.3, 0.35);
    people.forEach((p, i) => {
      const ang = (i / people.length) * Math.PI * 2 + 0.35;
      const ry = Math.atan2(p.houseV.x, p.houseV.z);
      if (i % 2 === 0) {
        const fwPos = houseWorld(p, -3.35, 0.4);
        placeProp(assets.firewood, fwPos.x, fwPos.z, ry + Math.PI / 2);
      } else {
        const brPos = houseWorld(p, -3.3, -1.6);
        placeProp(assets.barrel, brPos.x, brPos.z, ry);
      }
      // 村外周の柵（家々の間）
      const fAng = ang + Math.PI / people.length;
      placeProp(assets.fence, Math.sin(fAng) * 37, Math.cos(fAng) * 37, fAng);
    });
    // 質感の底上げ: 異方性フィルタで斜め視点のボケを減らし、法線を少し強める
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        for (const key of ['map', 'normalMap', 'roughnessMap']) {
          if (m[key]) m[key].anisotropy = maxAniso;
        }
        if (m.normalMap && m.normalScale) m.normalScale.set(1.15, 1.15);
      }
    });
    // 接地影: 建物・木の足元に柔らかい陰りを置く（AO的な陰り。実影の補助）
    const shadowTex = canvasTex((c, S) => {
      const g = c.createRadialGradient(S / 2, S / 2, S * 0.08, S / 2, S / 2, S * 0.5);
      g.addColorStop(0, 'rgba(0,0,0,0.85)');
      g.addColorStop(0.65, 'rgba(0,0,0,0.45)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, S, S);
    }, 1, 1);
    const contactMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.5, depthWrite: false });
    const addContact = (x, z, r, y = 0.035) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), contactMat);
      m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 1;
      scene.add(m);
    };
    addContact(hallPos.x, hallPos.z, 10.5);
    addContact(bellPos.x, bellPos.z, 2.6, 0.045);
    addContact(-9.2, 1.8, 2.2, 0.045);
    for (const p of people) addContact(p.home.x, p.home.z, 5.2);
    for (const item of streetLamps) addContact(item.group.position.x, item.group.position.z, 1.1, 0.045);
    for (const t of treePlacements) addContact(t.x, t.z, 2.4 * t.scale);
  } catch (err) {
    console.warn('[assets] Using box fallback:', err?.message || err);
  }
})();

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
      if (!w.alive || w === p || w.isPlayer || (w.insideHouse && w.insideHouse !== p.insideHouse)) continue;
      const d = w.mesh.position.distanceTo(p.mesh.position);
      if (d < sightRadius(w)) {
        const anon = isAnonWolf(p, w);
        const who = anon ? '正体不明の狼' : p.isPlayer ? '旅人（あなた）' : p.name;
        const text = `${state.day}日目の夜、${who}が明かりを消して闇に紛れるのを見た`;
        if (!w.witnesses.includes(text)) { w.witnesses.push(text); remember(w, text, 7); }
        if (!anon) adjustTrust(w, p, -12, '視界内でランタンを消した');
      }
    }
    if (p.isPlayer) say('明かり', '明かりを消した。自分の位置は知られにくいが、何も見えない。誰かに見られたかもしれない。');
  }
  if (p.isPlayer && on) say('明かり', '明かりをつけた。周りが見える代わりに、自分の位置も分かる。');
}
function isDashing(p) {
  // 狼形態は基礎速度1.5倍なので、歩きでも人間のダッシュ並みの速度になる。速度でなく構えで判定する
  if (p.isPlayer) return p.moveSpeed > (p.wolfForm ? 10 : 6.2);
  return p.pace === 'dash';
}
function noiseRadiusOf(p) {
  if (p.moveSpeed < 0.3) return 0;
  if (p.sneaking) return 2.2;
  if (isDashing(p)) return 17; // ダッシュの足音
  return 7.5;
}
// 足音・気配に気づく判定。人狼が雑に動くとバレる
function noiseUpdate(dt) {
  for (const p of people) {
    p.noiseCd = Math.max(0, p.noiseCd - dt);
    p.alert = Math.max(0, p.alert - dt);
  }
  for (const src of people) {
    if (!src.alive) continue;
    const nr = noiseRadiusOf(src);
    if (!nr) continue;
    for (const w of people) {
      if (!w.alive || w === src || (w.insideHouse && w.insideHouse !== src.insideHouse)) continue;
      const d = w.mesh.position.distanceTo(src.mesh.position);
      if (d > nr) continue;
      const loud = isDashing(src);
      if (w.isPlayer && src.role === 'wolf' && w.noiseCd <= 0) {
        w.noiseCd = 5;
        say('足音', loud ? 'ダッシュする足音が近づいてくる！ 何かが来る。' : '近くで足音がした。明かりの外に何かいる。');
      }
      if (!state.bellRung && !w.isPlayer && src.role === 'wolf' && w.role !== 'wolf') {
        // 村人AI: 足音に気づいて逃げ出し、見たことを覚える
        if (w.alert <= 0) {
          const who = isAnonWolf(src, w) ? '正体不明の狼' : src.isPlayer ? '旅人（あなた）' : src.name;
          const text = `${state.day}日目の夜、${src.wolfForm && !isAnonWolf(src, w) ? '狼の姿の' : src.wolfForm ? '' : '人間の姿の'}${who}が${loud ? '走って近づいてくる足音' : '近づいてくる気配'}に気づいて逃げた`;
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
    p.mesh.position.y = (p._airY || 0) + Math.abs(Math.cos(p.animPhase)) * 0.07; // 空中高さに歩行ボブを足すだけ（ジャンプを消さない）
    u.headG.rotation.x = wolfRun ? 0.22 : 0.04;
    // 足音: 自分・近くの住民（忍び足は小さく、走ると大きい）
    if (['intro', 'morning', 'night', 'practice'].includes(state.phase) && !p.sleeping && !(p._airY > 0.05)) {
      const stance = (p.sneaking || p.pace === 'sneak') ? 'sneak' : (p.moveSpeed > 5.2 || p.pace === 'dash') ? 'dash' : 'walk';
      const cadence = stance === 'dash' ? 3.2 : stance === 'sneak' ? 1.55 : 2.35;
      p.stepAcc = (p.stepAcc || 0) + dt * cadence;
      if (p.stepAcc >= 1) {
        p.stepAcc = 0;
        if (p.isPlayer) sound.playFootstep(stance, null, !!p.insideHouse);
        else if (p.mesh.position.distanceTo(player.mesh.position) < 25) sound.playFootstep(stance, p.mesh.position, !!p.insideHouse);
      }
    }
  } else {
    p.stepAcc = 0.6;
    const breathe = Math.sin(t * 1.7 + p.animPhase) * 0.035;
    u.legs[0].rotation.x *= 0.85; u.legs[1].rotation.x *= 0.85;
    u.arms[0].rotation.x = breathe; u.arms[1].rotation.x = -breathe;
    u.shoulders.position.y = (u.shouldersBaseY ?? 1.8) + breathe * 0.5;
    p.mesh.position.y = (p._airY || 0) + (p.mesh.position.y - (p._airY || 0)) * 0.8;
    u.headG.rotation.y = Math.sin(t * 0.45 + p.animPhase * 2) * 0.22;
  }
}


// ---------- 信頼度スコア（各AIが他8人に0〜100、初期50。行動ベースで常時更新） ----------
function adjustTrust(observer, target, delta, reason = '') {
  if (!observer || !target || observer === target || observer.isPlayer) return;
  const key = target.name;
  const before = observer.trust[key] ?? 50;
  observer.trust[key] = Math.max(0, Math.min(100, before + delta));
  if (Math.abs(delta) >= 6 && reason) {
    remember(observer, `${target.isPlayer ? '旅人' : target.name}への信頼が${delta > 0 ? '上がった' : '下がった'}: ${reason}`, 6);
  }
}
function trustEvent(observer, target, delta, reason, cooldownSec = 20) {
  const key = target.name + ':' + reason;
  const now = performance.now() / 1000;
  if (observer.trustCd[key] && now - observer.trustCd[key] < cooldownSec) return;
  observer.trustCd[key] = now;
  adjustTrust(observer, target, delta, reason);
}
function applyTrustDeltas(deltas) {
  if (!Array.isArray(deltas)) return;
  for (const d of deltas) {
    const from = people.find((q) => q.name === d.from && !q.isPlayer);
    const to = people.find((q) => q.name === d.to);
    if (from && to && Number.isFinite(d.delta)) {
      adjustTrust(from, to, Math.max(-15, Math.min(15, d.delta)), '昼の議論での評価');
    }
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

// ---------- 家の出入り・音・視覚記憶（反射層と知覚） ----------
function updateInside(p) {
  let inside = null;
  for (const owner of people) {
    const l = houseLocal(owner, p.mesh.position);
    if (Math.abs(l.a) < 2.55 && Math.abs(l.b) < 2.15) { inside = owner; break; }
  }
  p.insideHouse = inside;
  p.hidden = !!inside;
  if (p.isPlayer) state.playerHidden = !!inside;
  return inside;
}
function doorFront(owner, dist = 3.4) { return houseWorld(owner, 0, dist); }
function windowFront(owner, dist = 3.6) { return houseWorld(owner, dist, 0); }
function dirName(from, to) {
  const dx = to.x - from.x, dz = to.z - from.z;
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? '東' : '西') : (dz > 0 ? '南' : '北');
}
function nightClock() {
  const elapsed = Math.max(0, NIGHT_LENGTH - state.nightTimer);
  return `夜開始から約${Math.round(elapsed)}秒`;
}
// 音の出来事: 近くの住民が方角と時刻を記憶し、反射でそちらを向く
function soundEvent(pos, kind, radius = 34) {
  state.lastSoundAt = performance.now() / 1000;
  if (kind.includes('悲鳴') || kind.includes('割れる')) {
    state.lastSuspiciousAt = state.lastSoundAt;
    // 叫び・窓割れの方角から走ってくる者は疑われる
    for (const runner of people) {
      if (!runner.alive || runner.insideHouse || runner.moveSpeed < 5) continue;
      if (runner.mesh.position.distanceTo(pos) > 30) continue;
      for (const w of people) {
        if (w === runner || w.isPlayer || !w.alive) continue;
        trustEvent(w, runner, -8, '叫び・窓割れの方角から走ってきた', 30);
      }
    }
  }
  for (const w of people) {
    if (!w.alive || w.isPlayer) continue;
    const d = w.mesh.position.distanceTo(pos);
    if (d > radius) continue;
    const text = `${state.day}日目の夜、${nightClock()}に${dirName(w.mesh.position, pos)}の方で${kind}が聞こえた`;
    w.visualLog.push({ text, kind: 'sound' });
    if (w.visualLog.length > 60) w.visualLog.shift();
    remember(w, text, kind.includes('悲鳴') || kind.includes('割れる') ? 9 : 6);
    if (!w.insideHouse && !w.sleeping) {
      w.mesh.rotation.y = Math.atan2(pos.x - w.mesh.position.x, pos.z - w.mesh.position.z);
      w.alert = Math.max(w.alert, 4);
    }
  }
  if (player.alive && player.mesh.position.distanceTo(pos) <= radius && state.phase === 'night') {
    say('音', `${dirName(player.mesh.position, pos)}の方で${kind}が聞こえた。`);
  }
}
const raycaster = new THREE.Raycaster();
function hasLineOfSight(from, to) {
  const dir = to.clone().sub(from);
  const dist = dir.length();
  if (dist < 0.1) return true;
  raycaster.set(from, dir.normalize());
  raycaster.far = dist - 0.4;
  return raycaster.intersectObjects(occluders, false).length === 0;
}
// 視覚記憶: 視錐台＋レイキャストで、見えた対象を構造化ログへ（約1秒ごと）
function visualScan(p) {
  if (!p.alive || p.isPlayer || p.sleeping || state.phase !== 'night') return;
  const sight = sightRadius(p);
  const eye = p.mesh.position.clone(); eye.y = 2.0;
  const fwd = new THREE.Vector3(Math.sin(p.mesh.rotation.y), 0, Math.cos(p.mesh.rotation.y));
  const seenNow = new Set();
  const addLog = (key, text, importance = 5) => {
    seenNow.add(key);
    if (p.lastSeenKeys[key] && state.nightTimer > p.lastSeenKeys[key] - 4) return;
    p.lastSeenKeys[key] = state.nightTimer;
    p.visualLog.push({ text, kind: 'visual' });
    if (p.visualLog.length > 60) p.visualLog.shift();
    remember(p, text, importance);
  };
  for (const q of people) {
    if (q === p || !q.alive) continue;
    const d = p.mesh.position.distanceTo(q.mesh.position);
    if (!q.insideHouse && d <= sight) {
      const to = q.mesh.position.clone().sub(p.mesh.position).setY(0).normalize();
      if (d > 3 && fwd.dot(to) < 0.15) continue;
      const targetEye = q.mesh.position.clone(); targetEye.y = 1.6;
      if (!hasLineOfSight(eye, targetEye)) continue;
      const anonWolf = isAnonWolf(q, p);
      const farDark = !anonWolf && d > sight * 0.68 && !q.lanternOn && !(p.role === 'wolf' && p.wolfForm);
      const who = anonWolf ? '正体不明の狼' : farDark ? '正体不明の人影' : (q.isPlayer ? '旅人' : q.name);
      const form = q.role === 'wolf' && q.wolfForm ? '狼の姿' : '人の姿';
      addLog('person:' + (anonWolf ? 'wolf' : farDark ? 'shadow' : q.name),
        `${state.day}日目の夜、${nightClock()}に${who}（${form}・ランタン${q.lanternOn ? '点灯' : '消灯'}）を約${Math.round(d)}m先に見た`,
        q.role === 'wolf' && q.wolfForm ? 10 : 6);
      if (d < 5) maybeCapture(p, '至近距離ですれ違った');
      if (anonWolf) { if (p.role !== 'wolf') reflexFlee(p, q); continue; }
      // 信頼度: ランタン点灯で正面からすれ違う／一緒に移動で加点、忍び足接近・窓周辺うろつきで減点
      const qFwd = new THREE.Vector3(Math.sin(q.mesh.rotation.y), 0, Math.cos(q.mesh.rotation.y));
      if (q.lanternOn && d < 7 && qFwd.dot(to.clone().negate()) > 0.4) {
        trustEvent(p, q, 3, 'ランタン点灯で正面からすれ違った', 25);
      }
      if (d < 6 && p.moveSpeed > 1 && q.moveSpeed > 1 && qFwd.dot(fwd) > 0.6) {
        trustEvent(p, q, 2, '一緒に移動した', 25);
      }
      if (q.sneaking && d < 8 && fwd.dot(to) < 0.2) {
        trustEvent(p, q, -8, '忍び足で近づいてきた', 25);
      }
      for (const owner of people) {
        if (owner === q) continue;
        if (q.mesh.position.distanceTo(windowFront(owner)) < 4 && !q.insideHouse) {
          trustEvent(p, q, -6, '他家の窓周辺をうろついていた', 25);
          break;
        }
      }
    }
    // 家の電気と窓の状態
    const hd = p.mesh.position.distanceTo(q.home);
    if (hd <= sight + 6) {
      const winPos = houseWorld(q, 2.7, 0, 1.7);
      if (hasLineOfSight(eye, winPos)) {
        addLog('house:' + q.name,
          `${state.day}日目の夜、${nightClock()}に${q.isPlayer ? '旅人' : q.name}の家は電気${q.houseLight ? 'がついていた' : 'が消えていた'}${q.windowBroken ? '・窓が割れていた' : ''}`,
          q.windowBroken ? 9 : 4);
      }
    }
  }
  if (p.mesh.position.distanceTo(bellPos) <= sight + 4 && state.bellRopeCut) {
    addLog('bell-rope', `${state.day}日目の夜、${nightClock()}に中央の鐘の縄が切れているのを見た`, 9);
  }
}
// 決定的瞬間の画像キャプチャ（320x180 JPEG、最大2枚保持）
const captureTarget = new THREE.WebGLRenderTarget(320, 180);
function maybeCapture(p, reason) {
  if (p.isPlayer || p.captureCd > 0 || state.phase !== 'night') return;
  p.captureCd = 14;
  try {
    const eye = p.mesh.position.clone(); eye.y = 2.05;
    const fwd = new THREE.Vector3(Math.sin(p.mesh.rotation.y), -0.06, Math.cos(p.mesh.rotation.y));
    const cam = new THREE.PerspectiveCamera(58, 320 / 180, 0.1, 200);
    cam.position.copy(eye);
    cam.lookAt(eye.clone().add(fwd));
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(captureTarget);
    renderer.render(scene, cam);
    const buf = new Uint8Array(320 * 180 * 4);
    renderer.readRenderTargetPixels(captureTarget, 0, 0, 320, 180, buf);
    renderer.setRenderTarget(prevTarget);
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 180;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(320, 180);
    for (let y = 0; y < 180; y++) {
      const src = (179 - y) * 320 * 4;
      img.data.set(buf.subarray(src, src + 320 * 4), y * 320 * 4);
    }
    ctx.putImageData(img, 0, 0);
    p.captures.push(cv.toDataURL('image/jpeg', 0.72));
    if (p.captures.length > 2) p.captures.shift();
    p.visualLog.push({ text: `${state.day}日目の夜、${nightClock()}の決定的瞬間（${reason}）の光景を覚えている`, kind: 'capture' });
  } catch (e) { /* キャプチャ失敗はログのみで続行 */ }
}
// 反射層: 至近で狼を見たら即逃走／鐘へ。判断層へ再計画を要求する
function reflexFlee(p, threat) {
  if (p.isPlayer || !p.alive || state.bellRung || p.sleeping) return;
  if (p.reflexUntil > performance.now()) return;
  p.reflexUntil = performance.now() + 3500;
  p.alert = 7;
  const toBell = p.mesh.position.distanceTo(bellPos);
  const toHome = p.mesh.position.distanceTo(p.home);
  if (!state.bellRopeCut && toBell < toHome + 8) {
    p.goal = 'go-bell'; p.nightAction = 'bell-run'; p.pace = 'dash'; p.sneaking = false;
    setGoalTarget(p, bellPos.clone());
  } else {
    p.goal = 'go-home'; p.nightAction = 'flee'; p.pace = 'dash'; p.sneaking = false;
    setGoalTarget(p, doorFront(p));
  }
  requestAiTick(`${p.name}が至近距離で狼の姿を目撃して反射で逃げ出した。次の目標を決めること。`);
}
function enterHouse(p, owner) {
  setDoorOpen(owner, true);
  p.insideHouse = owner; p.hidden = true;
  if (p.isPlayer) state.playerHidden = true;
}
function exitHouse(p) {
  const owner = p.insideHouse;
  p.insideHouse = null; p.hidden = false; p.sleeping = false;
  if (p.isPlayer) state.playerHidden = false;
  if (owner) setDoorOpen(owner, false);
}

// ---------- UI ----------
const $ = (id) => document.getElementById(id);
function setPhase(t) { $('phase').textContent = t; }
// スマホではPCキー表記を出さない。ボタン名・ジェスチャーの言葉に置換する
function touchText(t) {
  if (!isTouchDevice || typeof t !== 'string') return t;
  return t
    .replace(/Rキーで/g, '「姿」ボタンで').replace(/Cキー忍び足/g, '「忍び足」ボタン').replace(/Cキーで/g, '「忍び足」ボタンで')
    .replace(/Lキーで/g, '「明かり」ボタンで').replace(/Eキーで/g, '「行動」ボタンで').replace(/Eキーを押して/g, '「行動」ボタンを押して')
    .replace(/Fキーで/g, '「襲撃」ボタンで').replace(/Tキーで/g, '「話す」ボタンで').replace(/Mキー／タブ/g, '右上の記録ボタン')
    .replace(/<b>R<\/b>で/g, '<b>「姿」ボタン</b>で').replace(/<b>E<\/b>で/g, '<b>「行動」ボタン</b>で')
    .replace(/<b>Eで/g, '<b>「行動」ボタンで').replace(/<b>F<\/b>で/g, '<b>「襲撃」ボタン</b>で')
    .replace(/<b>E<\/b>で起きる/g, '<b>「行動」ボタン</b>で起きる')
    .replace(/スペースキーを連打/g, '画面を連打').replace(/Spaceで/g, '上フリックで').replace(/Shiftで/g, 'スティック深押しで')
    .replace(/WASDで/g, 'スティックで').replace(/ダッシュは/g, '走る（スティック深押し）と')
    .replace(/Eで/g, '「行動」ボタンで').replace(/Fで/g, '「襲撃」ボタンで').replace(/Tで/g, '「話す」ボタンで');
}
let dialogueTimer = null;
function dialogueHasButtons() { return $('controls').children.length > 0; }
function showDialogue() { $('dialogue').classList.remove('dlgHidden'); }
// スマホでは説明を常時出さない。ボタンが無い表示は数秒で消える小トーストにする
function scheduleDialogueHide() {
  clearTimeout(dialogueTimer);
  if (!isTouchDevice || dialogueHasButtons()) return;
  const len = ($('line').textContent || '').length;
  dialogueTimer = setTimeout(() => {
    if (!dialogueHasButtons()) $('dialogue').classList.add('dlgHidden');
  }, Math.min(8000, Math.max(3600, 2600 + len * 55)));
}
function say(speaker, line) {
  $('speaker').textContent = speaker;
  $('line').textContent = touchText(line);
  $('dialogue').classList.remove('expanded');
  showDialogue();
  scheduleDialogueHide();
}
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
  document.body.classList.toggle('recordOpen', on);
  // パネルを閉じる時、内部の入力欄にフォーカスが残っていたら外す（移動キー復活）
  if (!on && $('chatPanel').contains(document.activeElement)) document.activeElement.blur();
  if (on) {
    state.unread = 0; updateRecordBadge();
    $('toasts').innerHTML = '';
    $('log').scrollTop = $('log').scrollHeight;
  }
}
$('recordTab').onclick = () => setRecordOpen(!state.recordOpen);
$('chatClose').onclick = () => setRecordOpen(false);

// ---------- 設定（音量・視点感度・画質） ----------
let appSettings = loadAudioSettings();
function applyGraphicsQuality(q) {
  appSettings.quality = q;
  if (q === 'low') {
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
  } else if (q === 'medium') {
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    if (moon.shadow.mapSize.x !== 1024) { moon.shadow.mapSize.set(1024, 1024); if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null; } }
  } else {
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    if (moon.shadow.mapSize.x !== 2048) { moon.shadow.mapSize.set(2048, 2048); if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null; } }
  }
  renderer.setSize(innerWidth, innerHeight);
}
function syncSettingsUi() {
  appSettings = loadAudioSettings();
  $('bgmVolRange').value = Math.round(appSettings.bgmVolume * 100);
  $('bgmVolVal').textContent = `${Math.round(appSettings.bgmVolume * 100)}%`;
  $('sfxVolRange').value = Math.round(appSettings.sfxVolume * 100);
  $('sfxVolVal').textContent = `${Math.round(appSettings.sfxVolume * 100)}%`;
  $('sensRange').value = Math.round(appSettings.mouseSensitivity * 100);
  $('sensVal').textContent = `${appSettings.mouseSensitivity.toFixed(1)}x`;
  $('qualitySelect').value = appSettings.quality;
}
function fillHowto() {
  const started = !['menu', 'prologue', 'card'].includes(state.phase);
  const partner = player.role === 'wolf' ? people.find((q) => q.role === 'wolf' && !q.isPlayer) : null;
  const roleList = ['wolf', 'seer', 'guard', 'hunter', 'villager']
    .map((r) => `<b>${ROLE_JP[r]}</b>　${touchText(ROLE_DESC[r])}`).join('<br>');
  const controlsText = isTouchDevice
    ? '左下スティックで移動（深押し・ダブルタップで走る）。画面スワイプで見回し、上フリックでジャンプ、下フリックで忍び足、画面ダブルタップで行動。右下のボタンで話す・明かり・姿・襲撃。'
    : 'WASDで移動、ドラッグで見回し、Spaceでジャンプ、Shiftで走る。E行動／T話す／C忍び足／L明かり／R姿を変える／F襲撃・撃つ／M村の記録。';
  $('howtoBody').innerHTML =
    (started
      ? `<div class="howtoHead">あなたの役職</div><b>${ROLE_JP[player.role]}</b>　${touchText(ROLE_DESC[player.role])}` +
        (partner ? `<br>相方の人狼: ${partner.name}` : '') +
        `<br>${ROLE_WIN[player.role]}`
      : `<div class="howtoHead">あなたの役職</div>役職カードをめくると分かる。`) +
    `<div class="howtoHead">遊び方</div>` +
    `夕方に村へ着き、夜は役職の行動を自分の足で行う。朝に犠牲者が発表され、公民館で議論して投票で処刑する。1日目は処刑投票なしで、まず夜を迎える。目撃したことだけが議論の材料になる。` +
    `<div class="howtoHead">役職一覧</div>${roleList}` +
    `<div class="howtoHead">操作</div>${controlsText}`;
}
function openSettings(on) {
  if (on) { syncSettingsUi(); fillHowto(); }
  $('settingsModal').style.display = on ? 'flex' : 'none';
}
$('settingsTab').onclick = () => { sound.unlock(); openSettings(true); };
$('settingsClose').onclick = () => openSettings(false);
$('settingsModal').addEventListener('click', (e) => { if (e.target === $('settingsModal')) openSettings(false); });
$('bgmVolRange').addEventListener('input', (e) => {
  sound.unlock();
  const v = Number(e.target.value) / 100;
  sound.setBgmVolume(v);
  $('bgmVolVal').textContent = `${Math.round(v * 100)}%`;
});
$('sfxVolRange').addEventListener('input', (e) => {
  sound.unlock();
  const v = Number(e.target.value) / 100;
  sound.setSfxVolume(v);
  $('sfxVolVal').textContent = `${Math.round(v * 100)}%`;
});
$('sensRange').addEventListener('input', (e) => {
  const v = Number(e.target.value) / 100;
  appSettings = saveAudioSettings({ mouseSensitivity: v });
  $('sensVal').textContent = `${v.toFixed(1)}x`;
});
$('qualitySelect').addEventListener('change', (e) => {
  const q = e.target.value;
  appSettings = saveAudioSettings({ quality: q });
  applyGraphicsQuality(q);
});
applyGraphicsQuality(appSettings.quality);
syncSettingsUi();
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => sound.unlock(), { passive: true }));

// ---------- AI接続エラー履歴（コピペ用。キー値は絶対に含めない） ----------
// メモリ内のみ保持し、リロードで消える（2026-12-14 ユーザー指示。古い履歴が残ると混乱するため）
const aiErrors = [];
try { localStorage.removeItem('werewolf-ai-errors'); } catch (e) {}
function recordAiError(kind, err) {
  const entry = {
    time: new Date().toLocaleString('ja-JP', { hour12: false }),
    kind,
    status: err && err.status != null ? err.status : null,
    code: (err && (err.code || (/^[A-Z][A-Z_0-9]*$/.test(err.message || '') ? err.message : err.name))) || 'UNKNOWN',
    model: (err && err.model) || null,
    message: String((err && err.message) || err || '').replace(/AQ\.[A-Za-z0-9_-]+/g, '[key]').slice(0, 500),
  };
  aiErrors.push(entry);
  if (aiErrors.length > 50) aiErrors.splice(0, aiErrors.length - 50);
  renderAiErrors();
  showAiErrors(true);
  return entry;
}
function aiErrorText() {
  return aiErrors.map((e, i) =>
    `[${i + 1}] ${e.time} / 呼び出し: ${e.kind} / HTTP: ${e.status ?? '-'} / コード: ${e.code}${e.model ? ' / モデル: ' + e.model : ''}\n    ${e.message}`
  ).join('\n');
}
function renderAiErrors() {
  $('errorList').textContent = aiErrorText() || '（エラーなし）';
  $('errorCount').textContent = aiErrors.length ? ` ${aiErrors.length}件` : '';
  $('errorTab').style.display = aiErrors.length ? 'flex' : 'none';
}
function showAiErrors(on) { $('errorPanel').style.display = on ? 'flex' : 'none'; if (on) renderAiErrors(); }
$('errorTab').onclick = () => showAiErrors(true);
$('errorClose').onclick = () => showAiErrors(false);
$('errorCopy').onclick = async () => {
  const text = '3Dアクション人狼 AI接続エラー履歴\n' + aiErrorText();
  try {
    await navigator.clipboard.writeText(text);
    $('errorCopy').textContent = 'コピーした';
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
    $('errorCopy').textContent = 'コピーした';
  }
  setTimeout(() => { $('errorCopy').textContent = 'エラー履歴を全部コピー'; }, 2000);
};
renderAiErrors();

function hud() {
  if (state.phase === 'practice') {
    $('hud').innerHTML = '<div class="hudDay">練習場<small>操作の練習</small></div>';
    refreshGuide();
    return;
  }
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
  $('staminaRow').style.display = (state.phase === 'night' || state.phase === 'practice') && !state.playerHidden ? 'flex' : 'none';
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
let lastObjPhaseKey = '', objTimer = null;
function refreshGuide() {
  const role = player.role;
  let objective = '', hint = '';
  const move = 'WASD 移動 / Space ジャンプ / ドラッグ 見回し';
  switch (state.phase) {
    case 'card':
      objective = '役職カードをめくって、自分の役職を確認する'; break;
    case 'intro':
      objective = '村を見て回るか、<b>1日目の夜を迎える</b>（初日は処刑なし）';
      hint = move + ' / T 近くの人と話す'; break;
    case 'night':
      if (state.bellRung) objective = '鐘が鳴った。全員が中央に集まってくる';
      else if (player.sleeping) objective = 'ベッドで寝ている（体力回復中）。<b>E</b>で起きる';
      else if (player.insideHouse) objective = role === 'seer' && !state.seerDone && player.insideHouse === player
        ? '机の占い道具に近づいて<b>Eで占う</b>。ベッドで寝る・電気の切り替えもできる'
        : '家の中。ベッドで寝る、電気を切り替える、ドアから外へ出る';
      else objective = {
        wolf: player.wolfForm ? '狼の姿で<b>襲撃する</b>。移動1.5倍、見られても誰かは分からない' : '<b>R</b>で狼の姿になって襲撃する。人間の姿では明かりを持って紛れる',
        seer: '自分の家に帰って籠り、<b>占い道具で占う</b>',
        guard: '守る相手の家前へ行き、<b>E</b>で見張る',
        hunter: '見回って人狼を探す。<b>F</b>で撃てる（弾' + state.ammo + '発）',
        villager: '家に籠って寝るか、見回る。襲撃に気づいたら<b>中央の鐘</b>へ走ってEで鳴らす',
      }[role];
      hint = player.sleeping ? 'E 起きる'
        : move + ' / Shift 走る（足音） / C 忍び足 / L 明かり / E 行動'
          + (role === 'wolf' ? ' / R 姿を変える' + (player.wolfForm ? ' / F 引っ掻く' : '') : '')
          + (role === 'hunter' ? ' / F 撃つ' : '')
          + ' / T 近くの人と話す';
      break;
    case 'emergency':
      objective = `緊急議論中（残り<b>${fmtRemain(discussionRemaining() ?? EMERGENCY_TIME_LIMIT)}</b>）。<b>発言して</b>、終わったら朝を迎える`;
      hint = '入力欄に書いて送信（何回でも発言できる）'; break;
    case 'practice':
      objective = '練習場。左の項目を1つずつ試す。終わったら<b>メニューへ戻る</b>';
      hint = move + ' / Shift 走る / C 忍び足 / L 明かり / E 行動 / T 話しかける / Esc メニューへ戻る'; break;
    case 'morning':
      objective = '犠牲者を確認して、<b>公民館で議論を始める</b>';
      hint = move + ' / T 近くの人と話す'; break;
    case 'discussion':
      objective = `議論中（残り<b>${fmtRemain(discussionRemaining() ?? DISCUSSION_TIME_LIMIT)}</b>）。<b>発言して</b>疑いを絞り、決まったら投票へ進む`;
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
  if (state.ghost) { objective = '幽霊として村を見守っている'; hint = 'WASD 移動 / Space 上昇 / Shift 下降'; }
  if (state.chatTarget) { objective = `${state.chatTarget.name}と話している。入力欄から発言する`; hint = '送信で発言 / 会話を終えるボタンで戻る'; }
  const key = objective + '|' + hint;
  if (key === lastGuide) { refreshTouchButtons(); return; }
  lastGuide = key;
  $('objective').innerHTML = objective ? '<span class="objLabel">今やること</span>' + touchText(objective) : '';
  $('objective').style.display = objective ? 'block' : 'none';
  // スマホでは目的ピルを常時出さない。フェーズが変わった時だけ数秒出して消す
  if (isTouchDevice) {
    const phaseKey = state.phase + (state.chatTarget ? ':chat' : '') + (state.ghost ? ':ghost' : '');
    if (phaseKey !== lastObjPhaseKey) {
      lastObjPhaseKey = phaseKey;
      $('objective').classList.remove('objHidden');
      clearTimeout(objTimer);
      objTimer = setTimeout(() => $('objective').classList.add('objHidden'), 4200);
    }
  }
  // 操作ガイドはキーキャップ＋短い言葉のチップ列（今使えるキーだけ）
  $('hint').innerHTML = hint ? hint.split(' / ').map((seg) => {
    const m = seg.match(/^(WASD|Shift|ドラッグ|[A-Z])(\s|　)?(.*)$/);
    return m ? `<span class="hintItem"><kbd>${m[1]}</kbd>${m[3] || ''}</span>` : `<span class="hintItem">${seg}</span>`;
  }).join('') + '<span class="hintItem"><kbd>M</kbd>村の記録</span>' : '';
  $('hint').style.display = hint ? 'flex' : 'none';
  refreshTouchButtons();
  refreshAbilities();
}

// スマホ: 今使えるボタンだけ出す。議論・投票中は操作系を消して文章に集中させる
function refreshTouchButtons() {
  if (!isTouchDevice) return;
  const ph = state.phase, role = player.role;
  const show = new Set();
  // 走る=スティック深押し/ダブルタップ、上フリック=ジャンプ。常時ボタンは置かない
  if (['intro', 'morning'].includes(ph) && player.alive) ['e', 't'].forEach((k) => show.add(k));
  if (ph === 'practice' && player.alive) ['e', 't', 'c', 'l'].forEach((k) => show.add(k));
  if (ph === 'night' && player.alive && !player.sleeping) {
    ['e', 't', 'c'].forEach((k) => show.add(k));
    if (!player.wolfForm) show.add('l');
    if (role === 'wolf') { show.add('r'); if (player.wolfForm) show.add('f'); }
    if (role === 'hunter') show.add('f');
  }
  if (ph === 'night' && player.sleeping) show.add('e');
  if (state.ghost) ['c'].forEach((k) => show.add(k));
  document.querySelectorAll('#touchBtns .tbtn').forEach((b) => {
    const k = b.dataset.tkey || b.dataset.thold;
    b.classList.toggle('show', show.has(k));
    if (k === 'f') b.lastChild.textContent = role === 'hunter' ? '撃つ' : '襲撃';
    if (k === 'l') b.classList.toggle('on', !!player.lanternOn);
    if (k === 'c') b.classList.toggle('on', !!player.sneaking);
    if (k === 'r') b.classList.toggle('on', !!player.wolfForm);
  });
  $('joyBase').style.display = show.size ? 'block' : 'none';
}

// ---------- 行動スロット（右下。クールダウンは扇形ゲージ＋残り秒数） ----------
// ボタンアイコンは単色の線画SVGのみ（イラスト調・絵文字調は使わない。2026-12-18ユーザー指示）
const lineIcon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const SLOT_ICON = {
  lunge: lineIcon('<path d="M6.5 3.5c.2 6-.6 11.5-2.3 17M12 3.5c.2 6-.6 11.5-2.3 17M17.5 3.5c.2 6-.6 11.5-2.3 17"/>'),
  claw: lineIcon('<path d="M6.5 3.5c.2 6-.6 11.5-2.3 17M12 3.5c.2 6-.6 11.5-2.3 17M17.5 3.5c.2 6-.6 11.5-2.3 17"/>'),
  form: lineIcon('<path d="M5.5 20.5 7.6 10 4.8 5.2 9.8 7 12 3.8 14.2 7l5-1.8L16.4 10l2.1 10.5"/><path d="M9.3 13.2h.01M14.7 13.2h.01" stroke-width="2.6"/>'),
  lantern: lineIcon('<path d="M9.5 3h5M12 3v2.2"/><path d="M8.2 7.2h7.6l1 10.3H7.2z"/><path d="M7.2 17.5h9.6M9.8 20.5h4.4"/><circle cx="12" cy="12.2" r="1.7"/>'),
  sneak: lineIcon('<ellipse cx="8.6" cy="15.6" rx="2.6" ry="4.4" transform="rotate(-14 8.6 15.6)"/><ellipse cx="16" cy="8.8" rx="2.6" ry="4.4" transform="rotate(-14 16 8.8)"/>'),
  action: lineIcon('<path d="M9.2 11.2V5.6a1.55 1.55 0 0 1 3.1 0V10l4 .9a2 2 0 0 1 1.5 2.3l-.9 4.5A3.2 3.2 0 0 1 13.8 20H12a5 5 0 0 1-4-2l-2.7-3.9a1.85 1.85 0 0 1 2.9-2.3l1 1.6"/>'),
  talk: lineIcon('<path d="M4 5.5h16v10.5H10l-4.5 3.8v-3.8H4z"/><path d="M8 10h8"/>'),
  bell: lineIcon('<path d="M12 3.5a5.8 5.8 0 0 1 5.8 5.8c0 3.8 1.3 5.4 2.3 6.4H3.9c1-1 2.3-2.6 2.3-6.4A5.8 5.8 0 0 1 12 3.5Z"/><path d="M10 19.2a2.1 2.1 0 0 0 4 0"/>'),
  gun: lineIcon('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.1"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>'),
};
let abilitySlots = [];
let lastAbilityKey = '';
function abilityDefs() {
  const role = player.role;
  if (!player.alive || state.over) return [];
  if (state.phase === 'night') {
    if (player.sleeping) return [{ id: 'action', key: 'E', label: '起きる', icon: 'action' }];
    const base = [
      { id: 'action', key: 'E', label: '行動', icon: 'action' },
      { id: 'lantern', key: 'L', label: '明かり', icon: 'lantern', active: player.lanternOn },
      { id: 'sneak', key: 'C', label: '忍び足', icon: 'sneak', active: player.sneaking },
    ];
    if (role === 'wolf') return [
      { id: 'lunge', key: 'F', label: '襲撃', icon: 'claw',
        cd: () => Math.max(state.lungeCd, player.attackCd), cdMax: ATTACK_CD,
        disabled: !player.wolfForm || state.bellRung,
        note: state.bellRung ? '鐘の後は不可' : player.wolfForm ? '近づいてF／ドアも壊せる' : '狼の姿で' },
      { id: 'form', key: 'R', label: player.wolfForm ? '人間に戻る' : '狼になる', icon: 'form', active: player.wolfForm },
      ...base,
    ];
    if (role === 'hunter') return [
      { id: 'gun', key: 'F', label: '撃つ', icon: 'gun', ammo: state.ammo, disabled: state.ammo <= 0, note: state.ammo <= 0 ? '弾切れ' : '' },
      ...base,
      { id: 'bell', key: '', label: '緊急の鐘', icon: 'bell', disabled: state.bellRung || state.bellRopeCut, note: state.bellRung ? '使用済み' : state.bellRopeCut ? '縄が切れている' : '中央でE' },
    ];
    return [...base,
      { id: 'bell', key: '', label: '緊急の鐘', icon: 'bell', disabled: state.bellRung || state.bellRopeCut, note: state.bellRung ? '使用済み' : state.bellRopeCut ? '縄が切れている' : '中央でE' },
      { id: 'talk', key: 'T', label: '話す', icon: 'talk' }];
  }
  if (state.phase === 'practice') return [
    { id: 'action', key: 'E', label: '行動', icon: 'action' },
    { id: 'talk', key: 'T', label: '話しかける', icon: 'talk' },
    { id: 'sneak', key: 'C', label: '忍び足', icon: 'sneak', active: player.sneaking },
    { id: 'lantern', key: 'L', label: '明かり', icon: 'lantern', active: player.lanternOn },
  ];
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

function syncDialogueButtons() {
  // 選択肢が多い時（投票・占い先）は広い配置にして全ボタンが押せるようにする
  $('dialogue').classList.toggle('many', $('controls').children.length >= 3);
  if (dialogueHasButtons()) { clearTimeout(dialogueTimer); showDialogue(); }
  else scheduleDialogueHide();
}
function controls(html) {
  $('controls').innerHTML = html;
  document.body.classList.toggle('choosing', !!html);
  syncDialogueButtons();
}
function button(label, fn, disabled = false) {
  const b = document.createElement('button'); b.textContent = label; b.disabled = disabled;
  b.onclick = fn; $('controls').appendChild(b);
  syncDialogueButtons();
  return b;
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
  sound.setBgm('day');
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
  for (const id of ['dialogue', 'hud', 'leftBottom', 'abilities', 'topRightBtns', 'hint', 'topBar', 'crosshair']) $(id).style.visibility = 'hidden';
  setRecordOpen(false);
  hud();
  let flipped = false;
  $('cardBtn').textContent = 'カードをめくる';
  $('cardBtn').onclick = () => {
    sound.unlock();
    if (!flipped) {
      flipped = true;
      sound.playCardFlip();
      $('deck').classList.add('riffle');
      setTimeout(() => { $('flipCard').classList.add('flipped'); }, 620);
      setTimeout(() => { $('deck').classList.remove('riffle'); }, 1150);
      $('cardBtn').textContent = '村へ入る';
      say('役職カード', `あなたの役職は「${ROLE_JP[player.role]}」。`);
    } else {
      $('cardOverlay').style.display = 'none';
      for (const id of ['dialogue', 'hud', 'leftBottom', 'abilities', 'topRightBtns', 'hint', 'topBar', 'crosshair']) $(id).style.visibility = 'visible';
      intro();
    }
  };
}

// ---------- 移動・カメラ ----------
const keys = {};
// スマホ専用UI（2026-12-17）: ジョイスティックのアナログ入力。movePlayerが読む
const joy = { x: 0, y: 0, mag: 0 };
const isTouchDevice = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouchDevice) document.body.classList.add('touch');
let joyDash = false; // スティック深押し/ダブルタップでダッシュ固定（PUBG式）
function setupTouchUi() {
  const base = $('joyBase'), knob = $('joyKnob');
  if (!base) return;
  let joyId = null, deepSince = 0, lastTap = 0;
  const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px,${dy}px)`; };
  const setDash = (on) => { joyDash = on; base.classList.toggle('dash', on); };
  base.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); sound.unlock();
    const now = performance.now();
    if (now - lastTap < 320) setDash(!joyDash); // スティックのダブルタップでダッシュ切替
    lastTap = now;
    joyId = e.pointerId; try { base.setPointerCapture(e.pointerId); } catch {} move(e);
  });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) move(e); });
  const end = (e) => {
    if (e.pointerId !== joyId) return;
    joyId = null; joy.x = joy.y = joy.mag = 0; deepSince = 0; setKnob(0, 0); setDash(false);
  };
  base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
  function move(e) {
    const r = base.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2 - 6, len = Math.hypot(dx, dy);
    if (len > max) { dx *= max / len; dy *= max / len; }
    setKnob(dx, dy);
    joy.x = dx / max; joy.y = dy / max; joy.mag = Math.min(1, Math.hypot(joy.x, joy.y));
    // 深押し: 端まで倒し続けたらダッシュ固定。倒しを戻すと解除
    if (joy.mag > 0.96) {
      if (!deepSince) deepSince = performance.now();
      else if (performance.now() - deepSince > 220) setDash(true);
    } else { deepSince = 0; if (joy.mag < 0.35) setDash(false); }
  }
  document.querySelectorAll('[data-tkey]').forEach((b) => {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sound.unlock(); pressKey(b.dataset.tkey); refreshTouchButtons(); });
    const off = (e) => { e.stopPropagation(); keys[b.dataset.tkey] = false; };
    b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
  });
  // 説明トーストはタップで展開/折りたたみ
  $('dialogue').addEventListener('pointerdown', (e) => {
    if (e.target.tagName === 'BUTTON') return;
    $('dialogue').classList.toggle('expanded');
  });
}
function typingInInput() {
  const a = document.activeElement;
  if (!a || (a.tagName !== 'INPUT' && a.tagName !== 'TEXTAREA')) return false;
  // 非表示の入力欄にフォーカスが残っていても入力中扱いにしない（防御）
  if (a.offsetParent === null && getComputedStyle(a).position !== 'fixed') return false;
  return true;
}
function pressKey(k, e = null) {
  keys[k] = true;
  if (k === 't') { e?.preventDefault(); tryTalkNearby(); }
  if (k === 'm') { setRecordOpen(!state.recordOpen); }
  if (k === 'escape' && state.recordOpen && !state.chatTarget) setRecordOpen(false);
  if (k === 'escape' && state.chatTarget) closePrivateChat();
  if (k === ' ' && state.struggle) { e?.preventDefault(); strugglePress(); return; }
  if (k === 'e') onAction();
  if (k === 'f') onRoleAction();
  if (k === 'l' && ['night', 'practice'].includes(state.phase) && player.alive && !player.sleeping) { setLantern(player, !player.lanternOn); if (state.phase === 'practice' && player.lanternOn) practiceMark('lantern'); hud(); }
  if (k === 'r' && state.phase === 'night' && player.alive && player.role === 'wolf' && !player.sleeping) {
    setWolfForm(player, !player.wolfForm);
    if (player.wolfForm) { setLantern(player, false, false); say('変身', '狼の姿になった。暗闇が見え、襲撃でき、移動は1.5倍速い。名札は消え、誰かは分からない。明かりは消えた。Rキーで人間に戻る。'); }
    else { setLantern(player, true, false); say('変身', '人間の姿に戻った。明かりを持ち、村人に紛れられる。襲撃はできない。'); }
    hud();
  }
  if (k === 'c' && ['night', 'practice'].includes(state.phase) && player.alive) {
    player.sneaking = !player.sneaking;
    say('忍び足', player.sneaking ? '忍び足になった。遅いが、足音はほぼしない。' : '忍び足をやめた。');
    hud(); refreshGuide();
  }
  if (k === 'escape' && state.phase === 'practice') exitPractice();
}
addEventListener('keydown', (e) => {
  if (typingInInput()) return; // チャット入力中はWASD等の移動・アクションキーを無効化
  pressKey(e.key.toLowerCase(), e);
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
addEventListener('focusin', (e) => { if (e.target.tagName === 'INPUT') for (const k in keys) keys[k] = false; });
let camYaw = 0, camPitch = 0, camDist = 10.5, dragging = false, lastX = 0, lastY = 0;
// 視点指はpointerIdで固定する。スティック指の動きで視点が跳ねる/離すと視点指が死ぬ問題の対策
let camPointerId = null, camStartX = 0, camStartY = 0, camStartT = 0, lastCamTap = 0, camStartPitch = 0, camStartYaw = 0;
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (camPointerId !== null) return;
  camPointerId = e.pointerId; dragging = true;
  lastX = camStartX = e.clientX; lastY = camStartY = e.clientY; camStartT = performance.now();
  camStartPitch = camPitch; camStartYaw = camYaw;
  if (state.struggle) strugglePress();
});
const camEnd = (e) => {
  if (e.pointerId !== camPointerId) return;
  camPointerId = null; dragging = false;
  if (!isTouchDevice) return;
  const dx = e.clientX - camStartX, dy = e.clientY - camStartY, dtMs = performance.now() - camStartT;
  // 上フリック=ジャンプ（幽霊は上昇）。フリック中の視点移動は取り消して視点を跳ねさせない
  if (dy < -48 && Math.abs(dy) > Math.abs(dx) * 1.4 && dtMs < 380) {
    camPitch = camStartPitch; camYaw = camStartYaw;
    keys[' '] = true; setTimeout(() => { keys[' '] = false; }, 260);
    return;
  }
  // 下フリック=忍び足切替（幽霊は下降）
  if (dy > 48 && Math.abs(dy) > Math.abs(dx) * 1.4 && dtMs < 380) {
    camPitch = camStartPitch; camYaw = camStartYaw;
    if (state.ghost) { keys['shift'] = true; setTimeout(() => { keys['shift'] = false; }, 500); }
    else pressKey('c');
    return;
  }
  // 画面ダブルタップ=行動
  if (Math.hypot(dx, dy) < 14 && dtMs < 300) {
    const now = performance.now();
    if (now - lastCamTap < 340) { pressKey('e'); lastCamTap = 0; } else lastCamTap = now;
  }
};
addEventListener('pointerup', camEnd);
addEventListener('pointercancel', camEnd);
addEventListener('pointermove', (e) => {
  if (!dragging || e.pointerId !== camPointerId) return;
  const sens = appSettings.mouseSensitivity || 1.0;
  camYaw -= (e.clientX - lastX) * 0.005 * sens;
  camPitch = Math.max(-0.85, Math.min(0.85, camPitch + (e.clientY - lastY) * 0.004 * sens));
  lastX = e.clientX; lastY = e.clientY;
});
addEventListener('wheel', (e) => {
  camDist = Math.max(5.5, Math.min(17, camDist + Math.sign(e.deltaY) * 1.1));
}, { passive: true });
let stamina = 1;
function segCross(p0, p1, q0, q1) {
  const d = (p1.x - p0.x) * (q1.z - q0.z) - (p1.z - p0.z) * (q1.x - q0.x);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((q0.x - p0.x) * (q1.z - q0.z) - (q0.z - p0.z) * (q1.x - q0.x)) / d;
  const u = ((q0.x - p0.x) * (p1.z - p0.z) - (q0.z - p0.z) * (p1.x - p0.x)) / d;
  return t > 0 && t < 1 && u >= 0 && u <= 1;
}
// 家の壁は通り抜けられない。ドア（開いている時）と割れた窓だけが通り道。
function wallBlocked(prev, pos) {
  for (const owner of people) {
    const l0 = houseLocal(owner, prev), l1 = houseLocal(owner, pos);
    // 家の矩形を横切る線分だけ判定する（片端が遠いだけで除外すると壁をすり抜ける）
    if ((l0.a > 3.4 && l1.a > 3.4) || (l0.a < -3.4 && l1.a < -3.4) || (l0.b > 3.0 && l1.b > 3.0) || (l0.b < -3.0 && l1.b < -3.0)) continue;
    const walls = [
      // [a0,b0,a1,b1, 通れる条件]
      [-2.7, -2.3, 2.7, -2.3, false],
      [-2.7, 2.3, -0.55, 2.3, false],
      [0.55, 2.3, 2.7, 2.3, false],
      [-0.55, 2.3, 0.55, 2.3, owner.doorOpen || owner.doorBroken],
      [-2.7, -2.3, -2.7, 2.3, false],
      [2.7, -2.3, 2.7, -0.55, false],
      [2.7, 0.55, 2.7, 2.3, false],
      [2.7, -0.55, 2.7, 0.55, owner.windowBroken],
    ];
    for (const [a0, b0, a1, b1, passable] of walls) {
      if (passable) continue;
      if (segCross({ x: l0.a, z: l0.b }, { x: l1.a, z: l1.b }, { x: a0, z: b0 }, { x: a1, z: b1 })) return true;
    }
  }
  return false;
}
function collide(pos, prev = null) {
  if (prev && wallBlocked(prev, pos)) { pos.copy(prev); return true; }
  if (Math.abs(pos.x - hallPos.x) < 7.6 && Math.abs(pos.z - hallPos.z) < 5.2) {
    const pushZ = (hallPos.z + 5.2) - pos.z, pushX = 7.6 - Math.abs(pos.x - hallPos.x);
    if (pushZ < pushX) pos.z = hallPos.z + 5.2;
    else pos.x = hallPos.x + Math.sign(pos.x - hallPos.x || 1) * 7.6;
  }
  const d = Math.hypot(pos.x, pos.z);
  if (d > 58) { pos.x *= 58 / d; pos.z *= 58 / d; }
  return false;
}
// 経路: 家を横切る直線は、その家の角を回り込む経路にする（反射層の経路探索）。
// 中央の家に壁押し付け状態で止まる問題（2026-12-15）への対策。
function segHitsHouse(a, b, o, pad = 0.55) {
  const l0 = houseLocal(o, a), l1 = houseLocal(o, b);
  const A = 2.7 + pad, B = 2.3 + pad;
  // 家の中が始点/終点の場合はドア経由ルーティング側で処理するので障害物にしない
  if (Math.abs(l1.a) < 2.55 && Math.abs(l1.b) < 2.15) return false;
  if (Math.abs(l0.a) < 2.55 && Math.abs(l0.b) < 2.15) return false;
  return segCross({ x: l0.a, z: l0.b }, { x: l1.a, z: l1.b }, { x: -A, z: -B }, { x: A, z: B })
    || segCross({ x: l0.a, z: l0.b }, { x: l1.a, z: l1.b }, { x: -A, z: B }, { x: A, z: -B })
    || segCross({ x: l0.a, z: l0.b }, { x: l1.a, z: l1.b }, { x: -A, z: -B }, { x: A, z: -B })
    || segCross({ x: l0.a, z: l0.b }, { x: l1.a, z: l1.b }, { x: -A, z: B }, { x: A, z: B });
}
function segHitsHall(a, b, pad = 1.0) {
  const A = 7.6 + pad, B = 5.2 + pad;
  const rel = (p) => ({ x: p.x - hallPos.x, z: p.z - hallPos.z });
  const l0 = rel(a), l1 = rel(b);
  if (Math.abs(l1.x) < A && Math.abs(l1.z) < B) return false;
  if (Math.abs(l0.x) < A && Math.abs(l0.z) < B) return false;
  return segCross(l0, l1, { x: -A, z: -B }, { x: A, z: B })
    || segCross(l0, l1, { x: -A, z: B }, { x: A, z: -B })
    || segCross(l0, l1, { x: -A, z: -B }, { x: A, z: -B })
    || segCross(l0, l1, { x: -A, z: B }, { x: A, z: B });
}
function houseContaining(pos) {
  for (const o of people) {
    const l = houseLocal(o, pos);
    if (Math.abs(l.a) < 2.55 && Math.abs(l.b) < 2.15) return o;
  }
  return null;
}
function doorWaypoint(owner, a, b) {
  const v = houseWorld(owner, a, b);
  v.doorOwner = owner; // moveNpcが近づいたらドアを開ける
  return v;
}
// 家の中⇔外は必ずドアを通る経路にする。直線で壁に押し付け続ける問題の根治
function routeTo(from, to, depth = 0) {
  if (depth === 0) {
    const fromHouse = houseContaining(from);
    const toHouse = houseContaining(to);
    if (fromHouse && fromHouse !== toHouse) {
      const out = doorWaypoint(fromHouse, 0, 3.7);
      return [doorWaypoint(fromHouse, 0, 1.5), out, ...routeTo(out, to, 1)];
    }
    if (toHouse && fromHouse !== toHouse) {
      const front = doorWaypoint(toHouse, 0, 3.7);
      return [...routeTo(from, front, 1), doorWaypoint(toHouse, 0, 1.5), to.clone()];
    }
    if (fromHouse && fromHouse === toHouse) return [to.clone()];
  }
  if (depth > 6) return [to.clone()];
  // 公民館（中央の大きな建物）も障害物として回り込む
  if (segHitsHall(from, to)) {
    const corners = [[-9.2, -6.8], [9.2, -6.8], [-9.2, 6.8], [9.2, 6.8]]
      .map(([x, z]) => new THREE.Vector3(hallPos.x + x, 0, hallPos.z + z));
    corners.sort((x, y) => (from.distanceTo(x) + x.distanceTo(to)) - (from.distanceTo(y) + y.distanceTo(to)));
    for (const c of corners) {
      if (!segHitsHall(from, c)) return [c, ...routeTo(c, to, depth + 1)];
    }
    return [corners[0], to.clone()];
  }
  const blocker = people.find((o) => segHitsHouse(from, to, o));
  if (!blocker) return [to.clone()];
  // 塞いでいる家の4つの角（少し外側）のうち、総距離が最短の角を回る
  const corners = [[-3.9, -3.5], [3.9, -3.5], [-3.9, 3.5], [3.9, 3.5]]
    .map(([a, b]) => houseWorld(blocker, a, b))
    .filter((c) => !people.some((o) => o !== blocker && segHitsHouse(c, c, o)));
  corners.sort((x, y) => (from.distanceTo(x) + x.distanceTo(to)) - (from.distanceTo(y) + y.distanceTo(to)));
  for (const c of corners) {
    if (!segHitsHouse(from, c, blocker) && !segHitsHall(from, c)) return [c, ...routeTo(c, to, depth + 1)];
  }
  return [corners[0] || to.clone(), to.clone()];
}
function setGoalTarget(p, to) {
  p.waypoints = routeTo(p.mesh.position, to);
  p.targetPos = null;
}
function movePlayer(dt) {
  // 会話相手が離れた・寝た・倒れた・場面が変わったら会話を自動で閉じる。
  // chatTarget が残り続けると移動が永久に止まる（2026-12-15 夜の会話バグ）。
  if (state.chatTarget) {
    const t = state.chatTarget;
    if (!t.alive || t.sleeping || !['intro', 'morning', 'night', 'practice'].includes(state.phase)
        || t.insideHouse !== player.insideHouse
        || t.mesh.position.distanceTo(player.mesh.position) > 7) closePrivateChat();
  }
  if (state.ghost) {
    // 幽霊: 実体なし。壁を抜け、Spaceで上昇・Shiftで下降、自由に見て回れる
    if (state.chatTarget) return;
    const f = ((keys['w'] ? 1 : 0) - (keys['s'] ? 1 : 0)) - joy.y;
    const r = ((keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0)) + joy.x;
    const up = (keys[' '] ? 1 : 0) - (keys['shift'] ? 1 : 0);
    const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
    const sp = 9;
    player.mesh.position.x += (-sin * f + cos * r) * sp * dt;
    player.mesh.position.z += (-cos * f - sin * r) * sp * dt;
    player.mesh.position.y = Math.max(0, Math.min(30, player.mesh.position.y + up * sp * dt));
    return;
  }
  // 朝・導入で家の中に残っていたら、閉じ込められないようドアの外へ出す
  if (['intro', 'morning'].includes(state.phase) && player.alive && !state.ghost) {
    for (const o of people) {
      const l = houseLocal(o, player.mesh.position);
      if (Math.abs(l.a) < 2.55 && Math.abs(l.b) < 2.15) {
        player.mesh.position.copy(doorFront(o, 3.6));
        player.insideHouse = null; player.hidden = false; state.playerHidden = false;
        break;
      }
    }
  }
  if (!player.alive || state.over || state.chatTarget || player.sleeping
      || !['intro', 'night', 'morning', 'practice'].includes(state.phase)) return;
  const f = ((keys['w'] ? 1 : 0) - (keys['s'] ? 1 : 0)) - joy.y;
  const r = ((keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0)) + joy.x;
  const dash = (keys['shift'] || joyDash) && !player.sneaking && stamina > 0.02 && (f || r);
  const staminaCap = 0.35 + 0.65 * (player.energy / 100); // 睡眠不足だと息が続かない
  stamina = Math.max(0, Math.min(staminaCap, stamina + (dash ? -dt * 0.3 : dt * 0.22)));
  // ジャンプ（Space／上フリック）。移動入力を保ったまま跳べ、空中でも下の水平移動がそのまま効く。
  // 高さは _airY で持ち、歩行アニメのボブと分離する（2026-12-18 歩きながらジャンプ）。
  if (keys[' '] && (player._airY || 0) <= 0.01 && !player._jumpV) {
    player._jumpV = (player.role === 'wolf' && player.wolfForm) ? 6.4 : 5.2;
    if (state.phase === 'practice') practiceMark('jump');
  }
  if (player._jumpV || (player._airY || 0) > 0) {
    player._jumpV = (player._jumpV || 0) - 14 * dt;
    player._airY = (player._airY || 0) + player._jumpV * dt;
    if (player._airY <= 0) { player._airY = 0; player._jumpV = 0; }
    player.mesh.position.y = player._airY;
  }
  if (!f && !r) return;
  const wolfBoost = state.phase === 'night' && player.role === 'wolf' && player.wolfForm ? 1.5 : 1;
  const speed = (player.sneaking ? 1.9 : dash ? 8.8 : 4.7) * wolfBoost * (0.82 + 0.18 * (player.energy / 100));
  const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
  const vx = (-sin * f + cos * r), vz = (-cos * f - sin * r);
  const len = Math.max(1, Math.hypot(vx, vz)); // ジョイスティックの倒し量で速度が変わる
  const prev = player.mesh.position.clone();
  player.mesh.position.x += (vx / len) * speed * dt;
  player.mesh.position.z += (vz / len) * speed * dt;
  if (collide(player.mesh.position, prev)) {
    // 壁に当たったら滑る（片軸だけ試す）
    const tryX = prev.clone(); tryX.x += (vx / len) * speed * dt;
    const tryZ = prev.clone(); tryZ.z += (vz / len) * speed * dt;
    if (!wallBlocked(prev, tryX)) player.mesh.position.copy(tryX);
    else if (!wallBlocked(prev, tryZ)) player.mesh.position.copy(tryZ);
  }
  updateInside(player);
  const targetRot = Math.atan2(vx, vz);
  let diff = targetRot - player.mesh.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  player.mesh.rotation.y += diff * Math.min(1, dt * 14);
  if (state.phase === 'practice') {
    if (player.sneaking) practiceMark('sneak');
    else if (dash) practiceMark('dash');
    else practiceMark('walk');
  }
}
function moveNpc(p, dt) {
  if (!p.alive || p.sleeping || (p.humanControlled && multi.conns.has(people.indexOf(p)))) return;
  if (!p.targetPos && p.waypoints.length) p.targetPos = p.waypoints.shift();
  if (!p.targetPos) return;
  // ドア経由ウェイポイントに近づいたら自分でドアを開ける（閉まったドアで止まらない）
  if (p.targetPos.doorOwner && p.mesh.position.distanceTo(p.targetPos) < 2.2) {
    setDoorOpen(p.targetPos.doorOwner, true);
  }
  const to = p.targetPos.clone().sub(p.mesh.position); to.y = 0;
  const dist = to.length();
  if (dist < 0.45) { p.targetPos = null; p._stuckT = 0; p._stuckPos = null; return; }
  to.normalize();
  const paceSpeed = p.pace === 'sneak' ? 1.6 : p.pace === 'dash' ? 5.2 : 2.6;
  const wolfBoost = state.phase === 'night' && p.role === 'wolf' && p.wolfForm ? 1.5 : 1;
  const sp = (p.nightAction === 'flee' || p.nightAction === 'bell-run') ? 4.6 * wolfBoost
    : paceSpeed * wolfBoost * (0.82 + 0.18 * (p.energy / 100));
  const prev = p.mesh.position.clone();
  const step = sp * dt;
  p.mesh.position.addScaledVector(to, step);
  if (collide(p.mesh.position, prev)) {
    // 壁スライド: 進行方向を左右に振って、壁に沿って進める角度を探す（世界軸試行は回転した壁に効かない）
    let slid = false;
    for (const deg of [35, -35, 65, -65, 90, -90]) {
      const rad = deg * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
      const dir = new THREE.Vector3(to.x * cos - to.z * sin, 0, to.x * sin + to.z * cos);
      const cand = prev.clone().addScaledVector(dir, step);
      if (!wallBlocked(prev, cand)) { p.mesh.position.copy(cand); slid = true; break; }
    }
    if (!slid) {
      p.mesh.position.copy(prev);
      const dest = (p.waypoints && p.waypoints.length) ? p.waypoints[p.waypoints.length - 1] : p.targetPos;
      if (dest) { p.waypoints = routeTo(p.mesh.position, dest); p.targetPos = null; }
    }
  }
  // スタック検知: 1.2秒でほぼ進んでいなければ経路を引き直す。家の中でも有効（ドア経由になる）
  p._stuckT = (p._stuckT || 0) + dt;
  if (!p._stuckPos) p._stuckPos = p.mesh.position.clone();
  if (p._stuckT > 1.2) {
    const moved = p.mesh.position.distanceTo(p._stuckPos);
    if (moved < 0.22 && dist > 1.0) {
      const dest = (p.waypoints && p.waypoints.length) ? p.waypoints[p.waypoints.length - 1] : p.targetPos;
      p._reroutes = (p._reroutes || 0) + 1;
      if (dest) {
        let wp = routeTo(p.mesh.position, dest);
        // 引き直しても同じなら横へ逃げるウェイポイントを挟む
        if (p._reroutes >= 2) {
          const side = new THREE.Vector3(-to.z, 0, to.x).multiplyScalar(p._reroutes % 2 ? 2.4 : -2.4);
          wp = [p.mesh.position.clone().add(side), ...wp];
          p._reroutes = 0;
        }
        p.waypoints = wp; p.targetPos = null;
      }
    } else p._reroutes = 0;
    p._stuckT = 0; p._stuckPos = p.mesh.position.clone();
  }
  updateInside(p);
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
    setGoalTarget(p, new THREE.Vector3(Math.sin(ang) * 6.5, 0, -5.2 + Math.cos(ang) * 3.2));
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
  sound.setBgm(winner === 'village' ? 'victory_village' : 'victory_wolf');
  showThinking(false);
  $('nightTimer').style.display = 'none';
  setPhase(winner === 'village' ? '村の勝利' : '人狼の勝利');
  const reveal = people.map((p) => `${p.name}=${ROLE_JP[p.role]}${p.alive ? '' : '（死亡）'}`).join(' / ');
  say('――', winner === 'village' ? '人狼はすべて倒れた。村に朝が戻った。' : '人狼の数が村人を上回った。村は闇に沈んだ。');
  log('役職公開', reveal);
  controls('');
  playEndingScene(winner);
  const showEndButtons = () => {
    controls('');
    button('真相を見る', () => { controls(''); startReplay(); button('もう一度遊ぶ', () => location.reload()); });
    button('もう一度遊ぶ', () => location.reload());
  };
  playEndingVideo(winner, showEndButtons);
}
function kill(p, cause) {
  if (!p.alive) return;
  p.alive = false;
  if (p.isPlayer && !state.ghost) {
    state.ghost = true;
    setTimeout(() => say('――', 'あなたは死んだ。幽霊になった。WASDで動き回り、Spaceで浮き上がり、Shiftで沈む。壁も抜けられる。'), 600);
  } p.hidden = false; p.mesh.visible = true;
  p.mesh.rotation.x = Math.PI / 2; p.mesh.position.y = 0.45;
  if (p.mesh.userData.label) p.mesh.userData.label.visible = false;
  setWolfForm(p, false);
  state.history.push(`${state.day}日目: ${p.name}が${cause}。`);
  observeAll(`${state.day}日目、${p.name}が${cause}`, 9, p);
  if (state.phase === 'night') state.deathsTonight.push(p);
  replayEvent(`${p.isPlayer ? 'あなた' : p.name}が${cause}（${ROLE_JP[p.role]}）`);
  log('訃報', `${p.name}が${cause}。`);
  hud();
}
// 目撃: 近くにいた住民が私的情報として覚え、翌日の議論で使う
function recordWitnesses(attacker, victim, what) {
  for (const w of people) {
    if (!w.alive || w === attacker || w === victim || w.isPlayer) continue;
    const d = w.mesh.position.distanceTo(victim.mesh.position);
    const radius = w.insideHouse ? (w.insideHouse === victim.insideHouse ? 99 : 6) : sightRadius(w);
    if (d < radius) {
      const anon = isAnonWolf(attacker, w);
      const form = anon ? '' : attacker.role === 'wolf' ? (attacker.wolfForm ? '狼の姿の' : '人間の姿の') : '';
      const text = `${state.day}日目の夜、${victim.name}の近くで${form}${anon ? '正体不明の狼' : attacker.isPlayer ? '旅人（あなた）' : attacker.name}らしい影が${what}のを見た`;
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
  const anchor = victim.insideHouse ? victim.insideHouse.home : victim.mesh.position;
  return guard.mesh.position.distanceTo(anchor) < 11;
}


// ---------- チャット（グループLINE風パネルの入力欄） ----------
function setChatAction(label, fn) {
  const b = $('chatActionBtn');
  if (!label) { b.classList.remove('show'); b.onclick = null; return; }
  b.textContent = label;
  b.onclick = fn;
  b.classList.add('show');
}
function setChatInput(on, title) {
  if (!on) setChatAction(null);
  $('chatInputRow').style.display = on ? 'flex' : 'none';
  if (title) $('chatTitle').textContent = title;
  if (on) setRecordOpen(true); // 議論・緊急議論・個別会話は入力欄が要るので開く
  // 入力欄を隠す時は必ずフォーカスを外す。隠れた入力欄にフォーカスが残ると
  // typingInInput() が真のままになり、WASD等の全キーが効かなくなる（2026-12-14バグ）
  if (!on && document.activeElement === $('chatInput')) $('chatInput').blur();
}
async function sendChat() {
  const input = $('chatInput');
  const text = input.value.trim();
  if (!text) return;
  if (state.chatBusy) {
    // 処理中でも発言を捨てない。終わったら自動で送る
    state.pendingChat = text;
    input.value = '';
    say('あなた', '発言を受け付けた。順番に届ける。');
    return;
  }
  input.value = '';
  if (state.doorChat) { sendDoorChat(text); return; }
  if (state.multiGuest && multi.hostConn && multi.hostConn.open && ['discussion', 'emergency'].includes(state.phase)) {
    log('あなた', text);
    state.history.push(`あなた: ${text}`);
    multi.hostConn.send({ type: 'chat', text });
    return;
  }
  state.chatBusy = true;
  log('あなた', text);
  state.history.push(`あなた: ${text}`);
  if (multi.host) broadcastMulti({ type: 'chat', name: multi.name, text });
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
        recordAiError(state.phase === 'emergency' ? '緊急議論の反応' : '議論の反応', e);
        showThinking(false);
        say('接続エラー', 'AIに接続できていない。もう一度送信すれば再試行できる。エラー履歴は画面に出した。');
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
    if (state.pendingChat) {
      const queued = state.pendingChat; state.pendingChat = null;
      $('chatInput').value = queued;
      setTimeout(sendChat, 300);
    }
    // 結論後にプレイヤーが発言したら、議論継続を再開する
    if (!state.discussionLooping && state.phase === 'discussion') runDiscussionLoop('discussion', '公民館で議論している');
    else if (!state.discussionLooping && state.phase === 'emergency') runDiscussionLoop('emergency', '緊急の鐘で全員が中央に集合し、緊急議論をしている');
  }
}
$('chatSend').onclick = sendChat;
$('chatInput').addEventListener('keydown', (e) => {
  // 入力が空のまま移動キーを押したら、会話を終えてそのまま歩き出す
  if (state.chatTarget && !e.isComposing && !$('chatInput').value
      && ['w', 'a', 's', 'd'].includes(e.key.toLowerCase())) {
    e.preventDefault(); e.stopPropagation();
    closePrivateChat();
    keys[e.key.toLowerCase()] = true;
    return;
  }
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendChat(); }
  if (e.key === 'Escape') {
    e.preventDefault();
    if (state.chatTarget) closePrivateChat();
    else $('chatInput').blur(); // 入力欄から抜けて移動キーに戻る
  }
  e.stopPropagation();
});

// ---------- 近接個別チャット ----------
function nearestPerson() {
  return people.filter((p) => p.alive && !p.isPlayer && p.insideHouse === player.insideHouse && !p.sleeping)
    .map((p) => ({ p, d: player.mesh.position.distanceTo(p.mesh.position) }))
    .sort((a, b) => a.d - b.d)[0];
}
function tryTalkNearby() {
  if (state.phase === 'practice') {
    const near = aimedPerson();
    if (near && practice.dummy && near.p === practice.dummy) {
      practiceMark('talk');
      say(practice.dummy.name, '練習相手だよ。本番では、こうやって近くの人に話しかけられる。');
    } else {
      say('練習場', '正面の相手に照準を合わせて話しかけてみよう。');
    }
    return;
  }
  if (state.chatTarget || state.over || !player.alive) return;
  if (!['intro', 'morning', 'night'].includes(state.phase) || state.playerHidden) return;
  const near = aimedPerson();
  if (!near) { say('会話', '照準に話せる人がいない。相手に照準を合わせてTキーで話しかけられる。'); return; }
  if (isAnonWolf(near.p, player)) { say('会話', '狼だ。誰かは分からない。話しかける相手ではない。'); return; }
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
  // 会話で上書きされた進行ボタンを、場面に応じて必ず戻す
  // （朝に話しかけると「公民館で議論を始める」が消えたままになるバグ、2026-12-15）
  if (state.phase === 'intro') button('1日目の夜を迎える', startNight);
  else if (state.phase === 'morning' && !state.ghost && !state.over) button('公民館で議論を始める', discussionRound);
  say('会話', '会話を終えた。');
  refreshGuide();
}

// ---------- 昼: 議論・投票 ----------
// 発言列を画面・履歴・投票・信頼度へ反映する（初回・継続・反応で共通）
async function applyDiscussionStatements(statements, phase) {
  applyTrustDeltas(statements.trust);
  for (const st of statements) {
    if (state.phase !== phase) break;
    const pp = people.find((q) => q.name === st.name && q.alive);
    if (!pp) continue;
    say(pp.name, st.text); log(pp.name, st.text);
    state.history.push(`${pp.name}: ${st.text}`);
    if (st.vote) state.votes[pp.name] = st.vote;
    pp.suspicion = st.vote ? `${st.vote}を疑っている` : pp.suspicion;
    if (st.belief) { pp.reflection = st.belief; remember(pp, `見立て: ${st.belief}`, 7); }
    observeAll(`${pp.name}の発言: ${st.text}`, 4, pp);
    for (const w of people) {
      if (w === pp || w.isPlayer || !w.alive) continue;
      if (w.witnesses.some((tx) => people.some((q) => q !== pp && st.text.includes(q.name) && tx.includes(q.name)))) {
        trustEvent(w, pp, 4, '議論証言が自分の目撃と一致した', 60);
      }
    }
    await sleep(2200);
  }
}
function voteTallyText() {
  const tally = {};
  for (const [voter, target] of Object.entries(state.votes || {})) {
    if (people.find((p) => p.name === voter)?.alive) tally[target] = (tally[target] || 0) + 1;
  }
  const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  return { sorted, text: sorted.map(([n, c]) => `${n}に${c}票`).join('、') || '票なし' };
}
// AI同士の議論継続ループ: プレイヤーが黙っていても結論が出るまで進む。
// プレイヤー発言（chatBusy）の間は待って割り込みを受け付け、終わったら続ける。
// 停止条件: AIが結論到達（settled）/ 投票先が過半数で2ラウンド不変 / 最大8ラウンド / フェーズ遷移。
const DISCUSSION_MAX_ROUNDS = 8;
async function runDiscussionLoop(phase, contextLabel) {
  if (state.discussionLooping) return;
  state.discussionLooping = true;
  const token = (state.discussionToken = (state.discussionToken || 0) + 1);
  let lastLeader = '', stableRounds = 0;
  try {
    for (let round = 1; round <= DISCUSSION_MAX_ROUNDS; round++) {
      await sleep(2600); // プレイヤーが割り込む間
      while (state.chatBusy && state.phase === phase && state.discussionToken === token) await sleep(600);
      if (state.phase !== phase || state.discussionToken !== token || state.over) return;
      showThinking(true); $('thinkingText').textContent = '住民たちが議論を続けている';
      state.discussionGenerating = true;
      let statements;
      try {
        statements = await generateDiscussionContinuation({ ...state, people, playerName: 'あなた' }, contextLabel, round);
      } catch (e) {
        state.discussionGenerating = false;
        showThinking(false);
        recordAiError('議論の継続生成', e);
        say('接続エラー', 'AIに接続できていないため議論の継続を止めた。発言を送れば再試行できる。');
        return;
      }
      showThinking(false);
      if (state.phase !== phase || state.discussionToken !== token) { state.discussionGenerating = false; return; }
      await applyDiscussionStatements(statements, phase);
      state.discussionGenerating = false;
      if (state.phase !== phase || state.discussionToken !== token) return;
      const { sorted, text } = voteTallyText();
      const leader = sorted.length ? sorted[0][0] : '';
      const aiAlive = people.filter((q) => q.alive && !q.isPlayer).length;
      if (leader && leader === lastLeader && sorted[0][1] * 2 > aiAlive) stableRounds++;
      else stableRounds = 0;
      lastLeader = leader;
      if (statements.settled || stableRounds >= 2) {
        say('公民館', `議論は結論に近づいた。現在の票: ${text}。${statements.summary || ''} 発言で覆すこともできるし、このまま投票へ進んでもいい。`);
        log('議論の結論', `${text}。${statements.summary || ''}`);
        return;
      }
    }
    if (state.phase === phase) {
      const { text } = voteTallyText();
      say('公民館', `議論は長引いた。現在の票: ${text}。発言を続けることも、投票へ進むこともできる。`);
    }
  } finally {
    if (state.discussionToken === token) state.discussionLooping = false;
    showThinking(false);
  }
}
function stopDiscussionLoop() {
  state.discussionToken = (state.discussionToken || 0) + 1;
  state.discussionLooping = false;
}

// 議論の制限時間: 昼の議論180秒、緊急議論90秒（2026-12-14 ユーザー指示）。
// 残り時間は上部バー＋「今やること」に表示。30秒前に警告。
// 時間切れで昼は自動で投票へ、緊急は自動で朝へ。発言生成・表示の途中なら終わるまで待つ。
const DISCUSSION_TIME_LIMIT = 180;
const EMERGENCY_TIME_LIMIT = 90;
function discussionRemaining() {
  if (!state.discussionDeadline) return null;
  return Math.max(0, Math.ceil((state.discussionDeadline - Date.now()) / 1000));
}
function fmtRemain(sec) { return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }
function startDiscussionTimer(phase, seconds) {
  stopDiscussionTimer();
  state.discussionDeadline = Date.now() + seconds * 1000;
  state.discussionTimeLimit = seconds;
  state.discussionWarned = false;
  $('nightTimer').style.display = 'block';
  state.discussionTimerId = setInterval(() => {
    if (state.phase !== phase) { stopDiscussionTimer(); return; }
    const remain = discussionRemaining();
    $('nightTimerBar').style.width = `${Math.max(0, remain / seconds * 100)}%`;
    refreshGuide();
    if (remain <= 30 && !state.discussionWarned) {
      state.discussionWarned = true;
      say('公民館', `議論の残り時間は30秒。${phase === 'discussion' ? '時間切れで投票に入る。' : '時間切れで朝を迎える。'}`);
    }
    if (remain <= 0) {
      // 発言の生成・表示やプレイヤー発言への反応が途中なら、終わるまで待ってから遷移
      if (state.chatBusy || state.discussionGenerating || state.discussionBusy) return;
      stopDiscussionTimer();
      stopDiscussionLoop();
      if (phase === 'discussion') {
        say('公民館', '制限時間だ。投票に入る。');
        log('議論', '制限時間（180秒）で投票へ移行した。');
        votePhase();
      } else {
        say('緊急議論', '制限時間だ。朝を迎える。');
        log('緊急議論', '制限時間（90秒）で朝へ移行した。');
        setChatInput(false, '村の記録');
        dawn();
      }
    }
  }, 250);
  refreshGuide();
}
function stopDiscussionTimer() {
  if (state.discussionTimerId) { clearInterval(state.discussionTimerId); state.discussionTimerId = null; }
  state.discussionDeadline = null;
  if (state.phase !== 'night') $('nightTimer').style.display = 'none';
}

async function discussionRound() {
  state.phase = 'discussion'; setPhase(`${state.day}日目・昼の議論`);
  sound.setBgm('discussion');
  startDiscussionTimer('discussion', DISCUSSION_TIME_LIMIT);
  gatherAtHall(); hud();
  say('公民館', '住民が公民館前に集まってきた。議論を始める。下の入力欄から何回でも発言できる。');
  setChatInput(true, '公民館の議論');
  setChatAction('投票へ進む', () => { if (!state.chatBusy) votePhase(); });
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
    recordAiError('議論の初回生成', e);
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
  await applyDiscussionStatements(statements, 'discussion');
  state.discussionBusy = false;
  if (state.phase === 'discussion') {
    say('公民館', '議論はこのまま続く。黙って聞いていてもいいし、発言で割り込んでもいい。疑いが固まったら「投票へ進む」を押せ。');
    runDiscussionLoop('discussion', '公民館で議論している');
  }
}

function votePhase() {
  stopDiscussionTimer();
  stopDiscussionLoop();
  state.phase = 'vote'; setPhase(`${state.day}日目・投票`);
  setChatInput(false, '村の記録'); setRecordOpen(false); refreshGuide();
  if (state.ghost) { say('公民館', '投票の時間だ。幽霊は見守るだけ。'); setTimeout(() => resolveVote(null), 2500); return; }
  say('公民館', '投票の時間だ。処刑する相手を選べ。');
  controls('');
  for (const p of people.filter((q) => q.alive && !q.isPlayer)) {
    button(p.name, () => resolveVote(p.name));
  }
  button('棄権する', () => resolveVote(null));
}
function resolveVote(playerVote) {
  sound.playVote();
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
    prefetchNightActions();
    button('夜へ', startNight);
    return;
  }
  const victim = people.find((p) => p.name === sorted[0][0]);
  say('公民館', `${victim.name}が処刑された。`);
  kill(victim, '処刑された');
  hud();
  const w = checkWin();
  if (w) { button('結果へ', () => endGame(w)); return; }
  prefetchNightActions();
  button('夜へ', startNight);
}

// ---------- 夜: 自由行動 ----------
function assignNightBehavior(p) {
  // 戦略層の判断が返るまでは初期目標（帰宅）を反射層が実行する。夜の時間は止めない。
  p.waypoints = []; p.targetPos = null; p.sleeping = false; p.sneaking = false; p.pace = 'normal';
  p.goal = 'go-home'; p.nightAction = 'home'; p.huntTarget = null; p.goalTarget = null;
  p.visualLog = []; p.captures = []; p.lastSeenKeys = {}; p.innerThought = ''; p.morningReflection = '';
  if (p.role === 'seer') p.seerDoneNight = false;
  setLantern(p, true, false);
  setGoalTarget(p, doorFront(p));
}

// 緊急の鐘: 全員が起きて中央へ集まる。人狼はその夜もう襲撃を続けにくい
function ringBell(ringer) {
  if (state.phase !== 'night' || state.bellRung || state.over) return false;
  if (state.bellRopeCut) {
    if (ringer.isPlayer) say('緊急の鐘', '鐘の縄が切れている！ 鳴らせない。誰かが先回りして切ったのだ。');
    log('緊急の鐘', '鐘の縄が切られていて、鳴らすことができなかった。');
    state.history.push(`${state.day}日目の夜、鐘の縄が切られていて鳴らせなかった。`);
    requestAiTick('鐘の縄が切られていて鳴らせなかった。各自の次の目標を決めること。');
    return false;
  }
  state.bellRung = true;
  state.bellTimer = 6; // 集合にかかる時間。済んだら緊急議論へ（固まらない）
  bellLight.intensity = 26;
  sound.playBell(bellPos);
  const who = ringer.isPlayer ? 'あなた' : ringer.name;
  say('緊急の鐘', `${who}が鐘を鳴らした！ 村中に響き渡り、全員が起きて中央へ集まってくる。`);
  log('緊急の鐘', `${who}が鐘を鳴らした。全員が中央へ集まってくる。`);
  state.history.push(`${state.day}日目の夜、${who}が緊急の鐘を鳴らし、全員が中央に集合した。`);
  people.forEach((p, i) => {
    if (!p.alive) return;
    p.sleeping = false; p.sneaking = false; p.hidden = false; p.insideHouse = null; p.mesh.visible = true;
    if (p.isPlayer) { state.playerHidden = false; controls(''); }
    // 鐘が鳴っても人狼の姿は強制的に解けない（2026-12-16 ユーザー指示）。
    // 狼の姿のまま集合すれば正体不明の狼として目撃されるだけ。その判断は本人に任せる。
    setLantern(p, true, false);
    if (!p.isPlayer) {
      const ang = (i / people.length) * Math.PI * 2;
      setGoalTarget(p, new THREE.Vector3(bellPos.x + Math.sin(ang) * 4.6, 0, bellPos.z + Math.cos(ang) * 4.6));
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
  sound.setBgm('discussion');
  $('nightTimer').style.display = 'none';
  setPhase(`${state.day}日目・緊急議論`);
  say('緊急議論', '全員が中央に集まった。今見たこと・聞いたことを話せ。発言は自由だ。');
  log('緊急の鐘', '全員が集合し、緊急議論が始まった。');
  setChatInput(true, '緊急議論');
  setChatAction('議論を終えて朝を迎える', () => { if (!state.chatBusy) { stopDiscussionTimer(); stopDiscussionLoop(); setChatInput(false, '村の記録'); dawn(); } });
  controls('');
  button('議論を終えて朝を迎える', () => { if (!state.chatBusy) { stopDiscussionTimer(); stopDiscussionLoop(); setChatInput(false, '村の記録'); dawn(); } });
  hud(); refreshGuide();
  startDiscussionTimer('emergency', EMERGENCY_TIME_LIMIT);
  runDiscussionLoop('emergency', '緊急の鐘で全員が中央に集合し、緊急議論をしている');
}
// 夜開始判断の先行発火（2026-12-17）: 夜の40秒をAI判断待ちで食わないよう、
// 「夜へ」ボタンが出た時点で判断を投げておく。結果が夜開始前に返れば開始直後に適用し、
// まだ返っていなければ夜の中で返り次第適用する（再発火しない）。
let nightPrefetch = null; // {day, promise, actions, error}
function prefetchNightActions() {
  if (state.over || nightPrefetch?.day === state.day) return;
  const day = state.day;
  const entry = { day, actions: null, error: null, promise: null };
  entry.promise = decideNightActions(
    { ...state, people, playerName: 'あなた', nightTimer: NIGHT_LENGTH },
    '夜が始まる直前だ。各人の今夜の最初の目標を決めること。',
  ).then((actions) => { entry.actions = actions; return actions; })
   .catch((e) => { entry.error = e; throw e; });
  entry.promise.catch(() => {}); // 夜開始前に失敗しても未処理拒否にしない。失敗表示は夜開始時に行う
  nightPrefetch = entry;
}
function startNight() {
  state.phase = 'night'; state.nightTimer = NIGHT_LENGTH; state.seerDone = false;
  sound.setBgm('night');
  state.deathsTonight = []; state.playerHidden = false; state.bellRung = false; bellLight.intensity = 0;
  setBellRopeCut(false); state.struggle = null; updateStruggleUi(); state.aiFailed = false;
  state.guardTarget = null;
  setPhase(`${state.day}日目・夜`);
  $('nightTimer').style.display = 'block';
  scene.fog.density = 0.075; moon.intensity = 0.05; hemi.intensity = 0.045;
  setSkyPreset('night');
  setStreetLamps(false); // 村の明かりは一斉に消える
  people.forEach((p) => setHouseLight(p, false, true));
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
  state.aiPaused = false; state.aiDecided = false; state.aiTickTimer = 7;
  hud(); refreshGuide();
  // 先行発火した判断が返っていれば夜の0秒目に適用する。未着なら返り次第適用し、再発火しない
  const pre = nightPrefetch?.day === state.day ? nightPrefetch : null;
  nightPrefetch = null;
  if (pre?.actions) {
    applyAiActions(pre.actions);
    state.aiDecided = true; state.aiFailed = false;
  } else {
    showThinking(true); $('thinkingText').textContent = '住民たちが今夜の目標を考えている（夜は進む）';
    runAiTick('夜が始まった。各人の今夜の目標を決めること。', pre?.promise || null);
  }
}
// AI住民の判断は実AIが行う。夜開始時＋約12秒ごと＋異変時に、全AI分を1回呼び出しで決める。
// コードは物理・移動・判定の実行だけを担う。失敗時は夜を止めて明示し、再試行できる（劣化テンプレート禁止）。
let aiTickQueued = null;
function requestAiTick(situation) {
  if (state.phase !== 'night' || state.bellRung || state.over) return;
  if (state.aiBusy) { aiTickQueued = situation; return; }
  runAiTick(situation);
}
async function runAiTick(situation = '', prefetched = null) {
  if (state.aiBusy || state.phase !== 'night' || state.bellRung || state.over) return;
  state.aiBusy = true;
  const nightDay = state.day;
  let actions;
  try {
    actions = await (prefetched || decideNightActions({ ...state, people, playerName: 'あなた' }, situation));
  } catch (e) {
    state.aiBusy = false;
    if (state.phase !== 'night' || state.over) return;
    // 失敗しても夜は止めない。前回の目標を反射層が実行し続ける。エラーは画面に出して再試行できる
    recordAiError('夜の行動判断', e);
    state.aiFailed = true;
    showThinking(false);
    say('接続エラー', 'AIに接続できていない。住民は直前の目標のまま動く。夜は止まらない。「再試行」を押してくれ。');
    log('システム', '接続できていないため新しい判断が返らなかった。夜は進む。再試行できる。');
    controls('');
    button('住民の判断を再試行', () => { controls(''); showThinking(true); runAiTick(situation); });
    state.aiTickTimer = 7;
    refreshGuide();
    return;
  }
  state.aiBusy = false;
  if (state.phase !== 'night' || state.day !== nightDay || state.bellRung || state.over) return;
  applyAiActions(actions);
  state.aiDecided = true;
  state.aiFailed = false;
  state.aiTickTimer = 7;
  showThinking(false);
  controls('');
  refreshGuide();
  if (aiTickQueued) { const q = aiTickQueued; aiTickQueued = null; runAiTick(q); }
}
function applyAiActions(actions) {
  for (const a of actions) {
    const p = people.find((q) => q.name === a.name && q.alive && !q.isPlayer);
    if (!p || p.sleeping) continue;
    const targetName = a.target_id || a.target;
    const target = targetName ? people.find((q) => q.name === targetName && q.alive) : null;
    const goal = a.goal || ({ home: 'go-home', 'flee-home': 'go-home', patrol: 'patrol', visit: 'knock', bell: 'go-bell', guard: 'guard-house', 'seer-home': 'divine', hunt: 'stalk', wait: 'hide' })[a.action];
    if (!goal) continue;
    if (a.inner_thought || a.plan) {
      p.innerThought = a.inner_thought || a.plan;
      p.plan = p.innerThought;
      remember(p, `今夜の意図: ${p.innerThought}`, 6);
    }
    if (a.knock_response === 'open' || a.knock_response === 'ignore') p.knockResponse = a.knock_response;
    const lantern = a.lantern || a.light;
    if (lantern === 'on' || lantern === 'off') setLantern(p, lantern === 'on');
    const stance = a.stance || a.pace;
    if (['walk', 'sneak', 'dash', 'normal'].includes(stance)) {
      p.pace = stance === 'walk' ? 'normal' : stance;
      p.sneaking = stance === 'sneak';
    }
    if (a.house_light === 'on' || a.house_light === 'off') {
      if (p.insideHouse === p) setHouseLight(p, a.house_light === 'on');
      p.houseLightPlan = a.house_light === 'on';
    }
    if (p.role === 'wolf' && (a.form === 'wolf' || a.form === 'human')) {
      setWolfForm(p, a.form === 'wolf');
      if (a.form === 'wolf') setLantern(p, false, false);
    }
    p.goal = goal;
    p.goalTarget = target;
    switch (goal) {
      case 'go-home':
        p.nightAction = 'home';
        if (p.insideHouse === p) { p.targetPos = houseWorld(p, p.bedLocal.a, p.bedLocal.b); p.waypoints = []; }
        else setGoalTarget(p, doorFront(p));
        break;
      case 'go-house':
        if (!target) break;
        p.nightAction = 'visit'; setGoalTarget(p, doorFront(target)); break;
      case 'knock':
        if (!target) break;
        p.nightAction = 'knock'; setGoalTarget(p, doorFront(target, 3.1)); break;
      case 'go-bell':
        if (p.role === 'wolf') break;
        p.nightAction = 'bell-run'; setGoalTarget(p, bellPos.clone()); break;
      case 'cut-bell':
        if (p.role !== 'wolf') break;
        p.nightAction = 'cut-bell'; setGoalTarget(p, bellPos.clone()); break;
      case 'break-in':
        if (p.role !== 'wolf' || !target) break;
        p.nightAction = 'break-in'; p.huntTarget = target;
        setGoalTarget(p, windowFront(target)); break;
      case 'stalk':
        if (p.role !== 'wolf') break;
        p.nightAction = 'hunt';
        if (target && target.role !== 'wolf') p.huntTarget = target;
        break;
      case 'guard-house':
        if (p.role !== 'guard' || !target) break;
        state.guardTarget = target; p.nightAction = 'guard';
        setGoalTarget(p, doorFront(target, 4.4)); break;
      case 'divine':
        if (p.role !== 'seer') break;
        if (target && target !== p && !p.seerDoneNight) p.seerTarget = target;
        p.nightAction = 'seer-home';
        if (p.insideHouse === p) { p.targetPos = houseWorld(p, p.tableLocal.a, p.tableLocal.b); p.waypoints = []; }
        else setGoalTarget(p, doorFront(p));
        break;
      case 'patrol': {
        const ang = Math.atan2(p.mesh.position.x, p.mesh.position.z) + 2.2;
        p.nightAction = 'patrol';
        p.waypoints = [new THREE.Vector3(Math.sin(ang) * 16, 0, Math.cos(ang) * 16), doorFront(p)];
        p.targetPos = null; break;
      }
      case 'hide':
        p.nightAction = 'wait'; p.waypoints = []; p.targetPos = null; break;
      default: break;
    }
  }
}


// 照準判定: カメラ中心（照準）が対象を捉えているか。近づくだけでは反応しない（2026-12-14 ユーザー指示）
function aimScore(worldPos, maxDist, minCos = 0.90) {
  const eye = player.mesh.position.clone(); eye.y += 2.08;
  const to = worldPos.clone().sub(eye);
  const dist = to.length();
  if (dist > maxDist || dist < 0.01) return null;
  const fwd = new THREE.Vector3(-Math.sin(camYaw) * Math.cos(camPitch), -Math.sin(camPitch), -Math.cos(camYaw) * Math.cos(camPitch));
  const cos = to.normalize().dot(fwd);
  return cos > minCos ? cos : null; // 既定は約25度以内
}
function aimedPerson() {
  let best = null;
  for (const q of people) {
    if (!q.alive || q.isPlayer || q.insideHouse !== player.insideHouse) continue;
    const pos = q.mesh.position.clone(); pos.y += 1.5;
    const s = aimScore(pos, 7);
    if (s != null && (!best || s > best.s)) best = { p: q, s, d: q.mesh.position.distanceTo(player.mesh.position) };
  }
  return best;
}
function nearestHouse() {
  return people.filter((p) => p.alive)
    .map((p) => ({ p, d: player.mesh.position.distanceTo(p.home) }))
    .sort((a, b) => a.d - b.d)[0];
}
function playerContext() {
  // プレイヤーの文脈アクション（Eキー）を1つに決める
  if (state.phase !== 'night' || !player.alive || state.over) return null;
  if (player.sleeping) return { id: 'wake', label: '起きる' };
  const inside = player.insideHouse;
  if (inside) {
    // 照準を合わせた対象だけが候補になる。複数捉えたら照準に最も近いもの
    const cands = [];
    const add = (ctx, a, b, y, maxDist) => {
      const wp = houseWorld(inside, a, b, y);
      // 室内は照準を絞る（約16度）。ベッドの判定が広くて占い机を奪わないよう、距離も減点する
      const s = aimScore(wp, maxDist, 0.96);
      if (s != null) cands.push({ ctx, s: s - player.mesh.position.distanceTo(wp) * 0.03 });
    };
    if (inside === player && player.role === 'seer' && !state.seerDone)
      add({ id: 'divine', label: '占い道具で占う相手を選ぶ', owner: inside }, inside.tableLocal.a, inside.tableLocal.b, 1.0, 3.2);
    add({ id: 'sleep', label: 'ベッドで寝る（体力回復）', owner: inside }, inside.bedLocal.a, inside.bedLocal.b, 0.8, 3.0);
    add({ id: 'light', label: `電気を${inside.houseLight ? '消す' : 'つける'}（窓明かりで外から見える）`, owner: inside }, inside.switchLocal.a, inside.switchLocal.b, 1.4, 3.2);
    add({ id: 'exit', label: 'ドアを開けて外へ出る', owner: inside }, 0, 2.3, 1.4, 6);
    if (inside.windowBroken)
      add({ id: 'exit-window', label: '割れた窓から外へ出る', owner: inside }, 2.7, 0, 1.4, 6);
    cands.sort((x, y) => y.s - x.s);
    if (cands.length) return cands[0].ctx;
    return { id: 'inside', label: `${inside.isPlayer ? '自分の家' : inside.name + 'の家'}の中。ベッド・電気・ドア・占い道具に照準を合わせると行動できる`, owner: inside };
  }
  if (!state.bellRung && aimScore(bellPos.clone().setY(2.2), 7) != null) {
    if (state.bellRopeCut) return { id: 'bell-cut-seen', label: '鐘の縄が切れている。鳴らせない' };
    if (player.role === 'wolf') return { id: 'cut-bell', label: '鐘の縄を切る（鳴らせなくする）' };
    return { id: 'bell', label: '鐘を鳴らして全員を集める' };
  }
  const near = nearestHouse();
  if (near && near.d < 7.5) {
    const owner = near.p;
    const l = houseLocal(owner, player.mesh.position);
    const nearDoor = aimScore(houseWorld(owner, 0, 2.3, 1.4), 7) != null;
    const nearWindow = aimScore(houseWorld(owner, 2.7, 0, 1.4), 7) != null;
    if (nearWindow && player.role === 'wolf' && player.wolfForm && !owner.windowBroken)
      return { id: 'break-window', label: `${owner.name}の家の窓を割って侵入する（大きな音）`, owner };
    if (nearWindow && owner.windowBroken)
      return { id: 'enter-window', label: '割れた窓から中へ入る', owner };
    if (nearDoor) {
      if (owner.isPlayer) return { id: 'enter-own', label: '家に入る', owner };
      if (player.role === 'guard') return { id: 'guard', label: `${owner.name}の家前で見張る（もう一度Eでノック）`, owner };
      return { id: 'knock', label: `${owner.name}の家のドアをノックする`, owner };
    }
  }
  return null;
}
function updatePrompt() {
  const el = $('prompt');
  if (!player.alive || state.over || state.chatTarget) { el.style.display = 'none'; return; }
  if (state.phase !== 'night') {
    if (['intro', 'morning', 'practice'].includes(state.phase)) {
      if (state.phase === 'practice' && aimScore(bellPos.clone().setY(2.2), 7) != null) {
        el.innerHTML = isTouchDevice ? '鐘を鳴らす' : '<kbd>E</kbd>鐘を鳴らす';
        el.style.display = 'block'; return;
      }
      const nearP = aimedPerson();
      if (nearP) {
        el.innerHTML = isTouchDevice
          ? `<b>${nearP.p.name}</b>　話しかける`
          : `<b>${nearP.p.name}</b>　<kbd>T</kbd>話しかける`;
        el.style.display = 'block'; return;
      }
    }
    el.style.display = 'none'; return;
  }
  const ctx = playerContext();
  if (ctx) {
    // 室内の汎用説明はスマホでは出さない（情報を減らす）。対象に照準が合った時だけ出す
    if (isTouchDevice && ctx.id === 'inside') { el.style.display = 'none'; return; }
    el.innerHTML = ctx.id === 'inside' || ctx.id === 'bell-cut-seen'
      ? touchText(ctx.label)
      : isTouchDevice ? touchText(ctx.label) : `<kbd>E</kbd>${ctx.label}`;
    el.style.display = 'block'; return;
  }
  const nearP = aimedPerson();
  if (nearP && !nearP.p.insideHouse) {
    el.innerHTML = isAnonWolf(nearP.p, player)
      ? '<b>正体不明の狼</b>'
      : isTouchDevice
        ? `<b>${nearP.p.name}</b>　話しかける`
        : `<b>${nearP.p.name}</b>　<kbd>T</kbd>話しかける`;
    el.style.display = 'block'; return;
  }
  el.style.display = 'none';
}

function onAction() {
  if (state.phase === 'practice') {
    if (aimScore(bellPos.clone().setY(2.2), 7) != null) {
      sound.playBell(bellPos);
      practiceMark('action');
      say('練習場', '鐘を鳴らした。本番の夜は、全員が中央に集まってくる。');
    } else {
      say('練習場', '中央の鐘に近づいて照準を合わせると行動できる。');
    }
    return;
  }
  if (state.phase !== 'night' || !player.alive || state.over) return;
  const ctx = playerContext();
  if (!ctx) { say('夜', '近くに行動できるものがない。家・鐘・ベッド・電気に近づけ。'); return; }
  switch (ctx.id) {
    case 'wake':
      player.sleeping = false;
      say('夜', `起きた。体力は${Math.round(player.energy)}。`);
      return;
    case 'sleep':
      player.sleeping = true;
      setLantern(player, false, false);
      say('睡眠', 'ベッドで寝た。体力が回復していく。外の気配には気づけない。Eキーで起きられる。');
      return;
    case 'light':
      setHouseLight(ctx.owner, !ctx.owner.houseLight);
      say('電気', ctx.owner.houseLight
        ? '電気をつけた。窓明かりで外から在宅が分かる。'
        : '電気を消した。家は真っ暗になった。');
      return;
    case 'divine': {
      say('占い', '占い道具を広げた。誰を占う？');
      controls('');
      people.filter((q) => q.alive && q !== player && !player.knowledge.some((k) => k.startsWith(q.name)))
        .forEach((q) => button(`${q.name}を占う`, () => {
          if (state.seerDone) return;
          state.seerDone = true;
          sound.playDivine();
          const result = q.role === 'wolf' ? '人狼だ' : '人狼ではない';
          player.knowledge.push(`${q.name}は${result}`);
          say('占い', `占い道具が示した。${q.name}は${result}。`);
          log('占い結果（あなただけ）', `${q.name}は${result}。`);
          controls('');
        }));
      return;
    }
    case 'exit':
      setDoorOpen(ctx.owner, true);
      player.mesh.position.copy(doorFront(ctx.owner, 3.3));
      updateInside(player);
      setTimeout(() => setDoorOpen(ctx.owner, false), 1200);
      say('夜', '外へ出た。闇が濃い。');
      return;
    case 'exit-window':
      player.mesh.position.copy(windowFront(ctx.owner, 3.6));
      updateInside(player);
      say('夜', '割れた窓から外へ出た。');
      return;
    case 'enter-own':
      setDoorOpen(player, true);
      player.mesh.position.copy(houseWorld(player, 0, 1.2));
      updateInside(player);
      setTimeout(() => setDoorOpen(player, false), 1200);
      say('夜', player.role === 'seer' && !state.seerDone
        ? '家に入った。机の占い道具に近づいてEキーで占える。ベッドで寝ることも、電気を切り替えることもできる。'
        : '家に入った。ベッドで寝れば体力が回復する。電気は窓明かりとして外から見える。');
      return;
    case 'enter-window':
      player.mesh.position.copy(houseWorld(ctx.owner, 1.4, 0));
      updateInside(player);
      say('夜', `${ctx.owner.name}の家の中に入った。`);
      return;
    case 'break-window':
      if (breakWindow(player, ctx.owner)) {
        player.mesh.position.copy(houseWorld(ctx.owner, 1.4, 0));
        updateInside(player);
      }
      return;
    case 'knock':
      knockDoor(player, ctx.owner);
      if (!ctx.owner.insideHouse) say('ノック', `${ctx.owner.name}の家のドアを叩いた。`);
      return;
    case 'guard':
      if (state.guardTarget === ctx.owner) { knockDoor(player, ctx.owner); return; }
      state.guardTarget = ctx.owner;
      say('護衛', `${ctx.owner.name}の家前で見張る。離れると守れない。`);
      return;
    case 'bell':
      ringBell(player);
      return;
    case 'cut-bell':
      cutBellRope(player);
      return;
    case 'bell-cut-seen':
      say('緊急の鐘', '鐘の縄が切れている。誰かが先回りして切ったのだ。直前に中央付近にいた者が怪しい。');
      return;
    default:
      return;
  }
}

function onRoleAction() {
  if (state.phase !== 'night' || !player.alive || state.over || player.sleeping) return;
  if (player.role === 'hunter') return shoot();
  if (player.role === 'wolf') {
    if (!player.wolfForm) { say('襲撃', '人間の姿では襲えない。Rキーで狼の姿になれ。'); return; }
    if (state.lungeCd > 0) return;
    state.lungeCd = LUNGE_CD;
    // 引っ掻き: その場で爪を振るだけ。飛びかかる移動は無い
    sound.playAttack('frontal', player.mesh.position);
    const victim = people.filter((q) => q.alive && !q.isPlayer && q.role !== 'wolf')
      .map((q) => ({ q, d: q.mesh.position.distanceTo(player.mesh.position) }))
      .filter(({ q, d }) => d < 2.1 && q.insideHouse === player.insideHouse)
      .sort((a, b) => a.d - b.d)[0];
    if (victim && !state.bellRung && player.attackCd <= 0) {
      resolveAttack(player, victim.q, player.sneaking && isBehind(player, victim.q) ? 'silent' : 'frontal');
      return;
    }
    if (victim && player.attackCd > 0) { say('襲撃', 'まだ襲えない。少し間を置け。'); return; }
    // 家の外でドアに爪を立てれば、頑張れば壊せる（5回・毎回大きな音）
    if (!player.insideHouse) {
      const near = nearestHouse();
      if (near && near.p !== player && !near.p.doorBroken
          && player.mesh.position.distanceTo(doorFront(near.p, 2.3)) < 1.7) {
        clawHouseDoor(player, near.p);
        return;
      }
    }
    say('襲撃', '爪を振ったが、届かなかった。');
    return;
  }
  // 村人側の対抗手段は鐘・逃走・籠る。Fキーのアクションは無い
  say('夜', '対抗手段は逃げるか、家に籠るか、中央の緊急の鐘を鳴らすことだ。');
}

function shoot() {
  if (state.ammo <= 0) { say('銃', '弾がない。'); return; }
  state.ammo--; hud();
  sound.playAttack('shot', player.mesh.position);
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


// 家は身を守る壁。ただし人狼が何度も爪を立てればドアは壊れる（毎回音が響き、中の者に伝わる）
function clawHouseDoor(attacker, owner) {
  if (owner.doorBroken) return;
  owner.doorHp = Math.max(0, (owner.doorHp ?? 5) - 1);
  sound.playAttack('frontal', doorFront(owner, 2.3));
  soundEvent(doorFront(owner, 2.3), 'ドアを引っ掻く音', 40);
  const occ = people.find((q) => q.alive && q.insideHouse === owner);
  if (occ && !occ.isPlayer) {
    occ.sleeping = false;
    remember(occ, `${state.day}日目の夜、ドアを引っ掻く音がした（残り${owner.doorHp}回で壊れそう）`, 9);
    requestAiTick('ドアを引っ掻かれている。中の者はどうするか決めること。');
  }
  if (owner.doorHp <= 0) {
    owner.doorBroken = true;
    setDoorOpen(owner, true);
    if (owner.doorPivot) owner.doorPivot.rotation.z = 0.5; // 壊れて傾いたドア
    soundEvent(doorFront(owner, 2.3), 'ドアが壊れる音', 60);
    state.history.push(`${state.day}日目の夜: ${owner.name}の家のドアが壊された`);
    if (attacker.isPlayer) say('襲撃', `${owner.name}の家のドアを壊した。中へ入れる。`);
    if (owner.isPlayer) say('襲撃', 'ドアが壊された！');
  } else if (attacker.isPlayer) {
    say('襲撃', `${owner.name}の家のドアを引っ掻いた。あと${owner.doorHp}回で壊れそうだ。音は響いている。`);
  } else if (owner.isPlayer) {
    say('襲撃', `ドアを引っ掻く音がする。あと${owner.doorHp}回で壊れそうだ。`);
  }
}
// ---------- 襲撃判定: 一撃で倒す（背後は無音、正面は叫びが上がる） ----------
function isBehind(attacker, victim) {
  const vf = new THREE.Vector3(Math.sin(victim.mesh.rotation.y), 0, Math.cos(victim.mesh.rotation.y));
  const to = attacker.mesh.position.clone().sub(victim.mesh.position).setY(0).normalize();
  return vf.dot(to) < -0.45;
}
function scream(victim) {
  sound.playScream(victim.mesh.position);
  recordWitnesses(state.struggle ? state.struggle.attacker : victim, victim, '襲いかかる');
  soundEvent(victim.mesh.position, '悲鳴', 60);
  for (const w of people) {
    if (!w.alive || w.isPlayer || w === victim || w.role === 'wolf' || w.sleeping) continue;
    if (w.mesh.position.distanceTo(victim.mesh.position) < 26) reflexFlee(w, victim);
  }
  requestAiTick('悲鳴が上がった。各自の次の目標を決めること。');
}
function resolveAttack(attacker, victim, mode) {
  // mode: 'silent'（背後・無音）/ 'frontal'（正面・叫びあり）。どちらも一撃
  if (!victim.alive || state.struggle || state.bellRung) return false;
  if (guardProtects(victim)) {
    say('夜', '護衛が襲撃を防いだ！ 人狼は闇に消えた。');
    log('夜の出来事', '何者かが襲われたが、護衛に阻まれたらしい。');
    state.history.push(`${state.day}日目の夜: 襲撃があったが護衛に防がれた。`);
    attacker.attackCd = attacker.isPlayer ? ATTACK_CD : 16;
    if (!attacker.isPlayer) { attacker.huntTarget = null; requestAiTick('襲撃が護衛に防がれた。次にどうするか決めること。'); }
    return true;
  }
  if (mode === 'silent') {
    sound.playAttack('silent', attacker.mesh.position);
    // 叫び声なし・一撃。目撃は視界内の者だけ
    for (const w of people) {
      if (!w.alive || w === attacker || w === victim || w.isPlayer || w.insideHouse) continue;
      if (w.mesh.position.distanceTo(victim.mesh.position) < sightRadius(w)) {
        const text = `${state.day}日目の夜、${victim.name}の背後に${isAnonWolf(attacker, w) ? '正体不明の狼' : (attacker.wolfForm ? '狼の姿の' : '') + (attacker.isPlayer ? '旅人' : attacker.name)}が忍び寄るのを見た`;
        if (!w.witnesses.includes(text)) { w.witnesses.push(text); remember(w, text, 10); }
        maybeCapture(w, '襲撃を目撃した');
      }
    }
    kill(victim, '人狼に襲われた');
    if (attacker.isPlayer) say('襲撃', `${victim.name}を背後から仕留めた。音はしなかった。`);
    if (victim.isPlayer) say('襲撃', '背後から襲われた……。');
    attacker.attackCd = attacker.isPlayer ? ATTACK_CD : 18;
    if (!attacker.isPlayer) attacker.huntTarget = null;
    const w = checkWin(); if (w) endGame(w);
    return true;
  }
  // 正面からでも一撃。ただし叫びが上がり、目撃と追跡の材料になる
  sound.playAttack('frontal', attacker.mesh.position);
  state.struggle = { attacker, victim, mode }; // scream() の目撃記録用に一時的に置く
  scream(victim);
  state.struggle = null;
  kill(victim, '人狼に襲われた');
  if (attacker.isPlayer) say('襲撃', `${victim.name}を引っ掻いて倒した。叫ばれた。`);
  if (victim.isPlayer) say('襲撃', '人狼に引っ掻かれた……。');
  attacker.attackCd = attacker.isPlayer ? ATTACK_CD : 18;
  if (!attacker.isPlayer) attacker.huntTarget = null;
  const w = checkWin(); if (w) endGame(w);
  requestAiTick('襲撃が成功した。各自の次の目標を決めること。');
  return true;
}
function updateStruggleUi() {
  const st = state.struggle;
  $('struggle').style.display = st ? 'block' : 'none';
  if (!st) return;
  const frac = st.victim.isPlayer
    ? st.progress / st.needed
    : st.attacker.isPlayer ? st.progress / st.needed : Math.min(1, st.aiProgress);
  $('struggleBar').style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`;
  $('struggleTitle').textContent = st.victim.isPlayer ? '襲われている！'
    : st.attacker.isPlayer ? `${st.victim.name}を押さえ込んでいる` : '襲撃が起きている';
  $('struggleHint').textContent = st.victim.isPlayer
    ? touchText(`スペースキーを連打して振りほどけ（あと${Math.max(0, st.needed - st.progress)}回）`)
    : st.attacker.isPlayer
      ? `Fキーを連打して仕留めろ（あと${Math.max(0, st.needed - st.progress)}回）。遅れると逃げられる`
      : '悲鳴の方角へ向かうか、鐘を鳴らすか判断しろ';
}
function strugglePress() {
  const st = state.struggle;
  if (!st) return;
  if (st.victim.isPlayer || st.attacker.isPlayer) {
    st.progress++;
    updateStruggleUi();
    if (st.progress >= st.needed) {
      if (st.victim.isPlayer) endStruggle(true);
      else endStruggle(false);
    }
  }
}
function endStruggle(escaped) {
  const st = state.struggle;
  if (!st) return;
  state.struggle = null;
  updateStruggleUi();
  const { attacker, victim } = st;
  attacker.attackCd = attacker.isPlayer ? ATTACK_CD : 18;
  if (!attacker.isPlayer) attacker.huntTarget = null;
  if (escaped) {
    say('抵抗', victim.isPlayer ? '振りほどいて逃げた！' : `${victim.name}が抵抗して逃げ切った。`);
    state.history.push(`${state.day}日目の夜、${victim.isPlayer ? '旅人' : victim.name}が襲撃に抵抗して逃げ切った。`);
    const text = `${state.day}日目の夜、${isAnonWolf(attacker, victim) ? '正体不明の狼' : (attacker.wolfForm ? '狼の姿の' : '') + (attacker.isPlayer ? '旅人（あなた）' : attacker.name)}に襲われ、抵抗して逃げ切った`;
    if (!victim.isPlayer && !victim.witnesses.includes(text)) { victim.witnesses.push(text); remember(victim, text, 10); }
    if (!victim.isPlayer) reflexFlee(victim, attacker);
    else { player.energy = Math.max(8, player.energy - 18); }
    requestAiTick('襲撃が抵抗されて失敗した。各自の次の目標を決めること。');
  } else {
    kill(victim, '人狼に襲われた');
    if (victim.isPlayer) say('襲撃', '抵抗が間に合わなかった……。');
    const w = checkWin(); if (w) endGame(w);
    requestAiTick('襲撃が成功した。各自の次の目標を決めること。');
  }
}
function struggleUpdate(dt) {
  const st = state.struggle;
  if (!st) return;
  st.timer -= dt;
  if (!st.victim.isPlayer && !st.attacker.isPlayer) {
    // AI同士: 被害者の体力と警戒で抵抗の進みが決まる（反射層）
    st.aiProgress += dt * (st.victim.energy >= 40 ? 0.42 : 0.24);
    updateStruggleUi();
    if (st.aiProgress >= 1) { endStruggle(true); return; }
  }
  if (st.timer <= 0) {
    // 時間切れ: プレイヤー被害者は捕まる。プレイヤー襲撃者は逃げられる
    endStruggle(!st.victim.isPlayer);
  }
}
// ---------- ドア越しチャット（名前は隠れる。名乗らないと誰か分からない） ----------
const URGENT_WORDS = ['狼', '襲われた', '助けて', '追われてる', '追われている', '逃げてる', '逃げている'];
const CONTEXT_WORDS = ['鐘', '電気', '広場', '森', '占い'];
function claimedNameOf(text) {
  for (const q of people) {
    if (!q.isPlayer && text.includes(q.name)) return q;
  }
  if (/旅人|あなた/.test(text) && /(だ|です|私|俺|僕)/.test(text)) return player;
  return null;
}
// キーワード判定と信頼度でドア開閉を即時分岐する（LLMを毎発言呼ばない）
function evaluateDoor(occupant, knocker, text) {
  const now = performance.now() / 1000;
  const claimed = claimedNameOf(text);
  let impersonation = false;
  if (claimed && claimed !== knocker) {
    const seenElsewhere = claimed.alive && claimed.mesh.position.distanceTo(doorFront(occupant.insideHouse || occupant)) > 14;
    if (!claimed.alive || seenElsewhere) impersonation = true;
  }
  if (impersonation) {
    adjustTrust(occupant, knocker, -100, 'なりすましが確定した');
    if (claimed) adjustTrust(occupant, claimed, 0, '');
    occupant.trust[knocker.name] = 0;
    return { branch: 'refuse', impersonation: true, trust: 0, claimed };
  }
  let delta = 0;
  if (claimed && claimed === knocker) delta += 4; // 正直に名乗った
  if (URGENT_WORDS.some((w) => text.includes(w))) {
    if (now - state.lastSoundAt < 10) delta += 5; // 直前に叫び・足音があった場合のみ信用
  }
  for (const w of CONTEXT_WORDS) {
    if (!text.includes(w)) continue;
    const fits = (w === '鐘' && (state.bellRopeCut || state.bellRung))
      || (w === '電気' && people.some((q) => q.houseLight))
      || (w === '広場' && knocker.mesh.position.distanceTo(bellPos) < 22)
      || w === '森' || w === '占い';
    if (fits) delta += 3;
  }
  if (delta) adjustTrust(occupant, knocker, delta, 'ドア越しの発言');
  const trust = occupant.trust[knocker.name] ?? 50;
  const suspicious = now - state.lastSuspiciousAt < 7;
  if (trust >= 70 && !suspicious) return { branch: 'open', trust, claimed };
  if (trust >= 40 && !suspicious) return { branch: 'ask', trust, claimed };
  return { branch: 'refuse', trust, claimed, suspicious };
}
function doorSay(text) {
  // 名前は隠す
  log('ドア越しの声', text);
  say('ドア越しの声', text);
}
function openDoorFor(owner, knocker) {
  setDoorOpen(owner, true);
  state.doorChat = null;
  setChatInput(false, '村の記録');
  controls('');
  if (knocker.isPlayer) {
    say('ドア', 'ドアが開いた。中へ入れる。');
  } else if (owner === player || people.some((q) => q.isPlayer && q.insideHouse === owner)) {
    say('ドア', `${knocker.name}が立っていた。`);
    if (knocker.role === 'wolf' && knocker.wolfForm) resolveAttack(knocker, player, 'frontal');
  }
  if (!knocker.isPlayer && knocker.role === 'wolf' && knocker.wolfForm) {
    const occ = people.find((q) => q.alive && q.insideHouse === owner && !q.isPlayer);
    if (occ) resolveAttack(knocker, occ, 'frontal');
  }
  setTimeout(() => { if (!people.some((q) => q.insideHouse === owner && q.mesh.position.distanceTo(doorFront(owner)) < 2)) setDoorOpen(owner, false); }, 3000);
}
function refuseDoor(owner, occupant) {
  state.doorChat = null;
  setChatInput(false, '村の記録');
  controls('');
  if (occupant && !occupant.isPlayer) {
    // 室内で距離を取る
    occupant.targetPos = houseWorld(owner, -1.8, -1.6);
    occupant.waypoints = [];
  }
}
// プレイヤーが外、AIが室内: クイック発話＋自由入力
function startDoorChatAsKnocker(owner, occupant) {
  state.doorChat = { owner, occupant, knocker: player, asked: false };
  setChatInput(true, 'ドア越し（名前は相手に伝わらない）');
  doorSay('……誰だ。名乗れ。');
  controls('');
  const quick = [
    ['名乗る', '旅人のあなただ。名乗る。'],
    ['追われている、入れてくれ', '狼に追われている。助けて、入れてくれ。'],
    ['話がある、開けてくれ', '話がある。開けてくれ。'],
    ['今は危険だ、開けるな', '今は危険だ。開けるな。鐘の近くで音がした。'],
  ];
  for (const [label, text] of quick) button(label, () => sendDoorChat(text));
  button('立ち去る', () => { refuseDoor(owner, occupant); say('ドア', 'ドアの前を離れた。'); });
  $('chatInput').focus();
}
function sendDoorChat(text) {
  const dc = state.doorChat;
  if (!dc) return;
  log('ドア越しの声', text);
  state.history.push(`ドア越し: ${text}`);
  const { owner, occupant, knocker } = dc;
  if (knocker.isPlayer) {
    const r = evaluateDoor(occupant, knocker, text);
    if (r.branch === 'open') {
      doorSay('……分かった。開ける。');
      openDoorFor(owner, knocker);
    } else if (r.branch === 'ask' && !dc.asked) {
      dc.asked = true;
      // 窓から覗いて姿とランタンを確認する
      occupant.targetPos = houseWorld(owner, 1.9, 0); occupant.waypoints = [];
      doorSay('さっきどこにいた？ 窓から見せろ。明かりをつけているか。');
      if (knocker.lanternOn && !knocker.wolfForm) adjustTrust(occupant, knocker, 6, '窓から姿とランタンを確認できた');
    } else if (r.branch === 'ask' && dc.asked) {
      const trust = occupant.trust[knocker.name] ?? 50;
      if (trust >= 55) { doorSay('……よし、開ける。'); openDoorFor(owner, knocker); }
      else { doorSay('信用できない。今夜は開けない。'); refuseDoor(owner, occupant); }
    } else {
      doorSay(r.impersonation ? '嘘だ。その人はここにはいない。開けない。' : '……開けない。帰ってくれ。');
      refuseDoor(owner, occupant);
    }
    return;
  }
  // プレイヤーが室内、AIが外: プレイヤーが開ける／無視を選ぶ（名前は隠れたまま）
  doorSay(text);
}
// AIが外、プレイヤーが室内
function startDoorChatAsOccupant(owner, knocker) {
  state.doorChat = { owner, occupant: player, knocker, asked: false };
  setChatInput(true, 'ドア越し（相手の名前は分からない）');
  // 人狼は別人の名前を騙ることがある
  let line = '話がある。開けてくれ。';
  if (knocker.role === 'wolf') {
    const fake = people.find((q) => !q.isPlayer && q !== knocker && q.alive);
    line = fake ? `${fake.name}だ。追われている、入れてくれ。` : line;
  } else if (knocker.alert > 0) {
    line = '狼に追われている。助けて、入れてくれ。';
  } else {
    line = `${knocker.name}だ。話がある、開けてくれ。`;
  }
  doorSay(line);
  controls('');
  button('ドアを開ける', () => openDoorFor(owner, knocker));
  button('無視する', () => { refuseDoor(owner, player); say('ドア', '息を潜めて無視した。'); });
  button('さっきどこにいた？', () => {
    doorSay('さっきどこにいた？');
    setTimeout(() => {
      if (state.doorChat && state.doorChat.knocker === knocker) {
        doorSay(knocker.role === 'wolf' ? '広場の近くにいた。鐘の音がして逃げてきた。' : '自分の家にいた。電気をつけていた。');
      }
    }, 900);
  });
}
// ノック: 室内は誰か分からないまま開ける／無視を選ぶ
function knockDoor(knocker, owner) {
  sound.playKnock(doorFront(owner));
  soundEvent(doorFront(owner), 'ドアをノックする音', 20);
  const occupants = people.filter((q) => q.alive && q.insideHouse === owner);
  state.pendingKnocks.push({ knocker, owner, at: performance.now() / 1000, spoke: false });
  if (!occupants.length) {
    if (knocker.isPlayer) say('ノック', `${owner.name}の家だ。返事はない。留守か、無視されている。`);
    requestAiTick('ドアがノックされた。各自の次の目標を決めること。');
    return;
  }
  const occupant = occupants[0];
  if (!occupant.isPlayer) {
    const text = `${state.day}日目の夜、${nightClock()}に自宅のドアをノックされた（誰かは分からない）`;
    occupant.visualLog.push({ text, kind: 'sound' });
    remember(occupant, text, 8);
  }
  if (knocker.isPlayer && !occupant.isPlayer) {
    if (occupant.sleeping) { say('ノック', '返事はない。寝ているのかもしれない。'); return; }
    startDoorChatAsKnocker(owner, occupant);
    return;
  }
  if (occupant.isPlayer && !knocker.isPlayer) {
    if (player.sleeping) { say('ノック', 'ドアをノックする音で目が覚めた。誰が来たかは分からない。'); player.sleeping = false; }
    startDoorChatAsOccupant(owner, knocker);
    return;
  }
  // AI同士: 信頼度とキーワードで即時分岐（名乗りは本名か、狼の騙りか）
  if (occupant.sleeping) return;
  let line = `${knocker.name}だ。話がある、開けてくれ。`;
  if (knocker.role === 'wolf' && knocker.goal === 'knock') {
    const fake = people.find((q) => !q.isPlayer && q !== knocker && q.alive);
    if (fake) line = `${fake.name}だ。追われている、入れてくれ。`;
  }
  if (player.mesh.position.distanceTo(owner.home) < 14) doorSay(line);
  const r = evaluateDoor(occupant, knocker, line);
  if (r.branch === 'open') {
    openDoorFor(owner, knocker);
  } else if (r.branch === 'ask') {
    occupant.targetPos = houseWorld(owner, 1.9, 0); occupant.waypoints = [];
    if (knocker.lanternOn && !knocker.wolfForm) {
      adjustTrust(occupant, knocker, 6, '窓から姿とランタンを確認できた');
      if ((occupant.trust[knocker.name] ?? 50) >= 55) openDoorFor(owner, knocker);
    }
  } else {
    refuseDoor(owner, occupant);
  }
  requestAiTick('ドアがノックされた。各自の次の目標を決めること。');
}

// 窓割り侵入: 破壊音で方角が伝わり、割れた窓が証拠として残る
function breakWindow(attacker, owner) {
  if (owner.windowBroken) return false;
  setWindowBroken(owner, true);
  sound.playGlassBreak(houseWorld(owner, 2.7, 0));
  soundEvent(houseWorld(owner, 2.7, 0), '窓ガラスが割れる音', 55);
  log('夜の出来事', 'どこかで窓ガラスが割れる音がした。');
  state.history.push(`${state.day}日目の夜、窓ガラスが割れる音が響いた。`);
  for (const w of people) {
    if (!w.alive || w.isPlayer || w === attacker || w.insideHouse) continue;
    if (w.mesh.position.distanceTo(owner.home) < sightRadius(w)) {
      const text = `${state.day}日目の夜、${owner.isPlayer ? '旅人' : owner.name}の家の窓を${isAnonWolf(attacker, w) ? '正体不明の狼' : (attacker.wolfForm ? '狼の姿の' : '') + (attacker.isPlayer ? '旅人' : attacker.name)}が割るのを見た`;
      if (!w.witnesses.includes(text)) { w.witnesses.push(text); remember(w, text, 10); }
      maybeCapture(w, '窓割りを目撃した');
    }
  }
  if (attacker.isPlayer) say('窓割り', `${owner.name}の家の窓を割った。大きな音が響いた。窓から中へ入れる。`);
  requestAiTick('窓ガラスが割れる音がした。各自の次の目標を決めること。');
  return true;
}
// 鐘の縄を切る（人狼のみ）
function cutBellRope(cutter) {
  if (state.bellRopeCut) return false;
  setBellRopeCut(true);
  sound.playRopeCut();
  for (const w of people) {
    if (!w.alive || w.isPlayer || w === cutter || w.insideHouse) continue;
    if (w.mesh.position.distanceTo(bellPos) < sightRadius(w)) {
      const text = `${state.day}日目の夜、中央の鐘の近くで${isAnonWolf(cutter, w) ? '正体不明の狼' : cutter.isPlayer ? '旅人（あなた）' : cutter.name}を見た。その後、鐘の縄が切れていた`;
      if (!w.witnesses.includes(text)) { w.witnesses.push(text); remember(w, text, 10); }
      maybeCapture(w, '鐘の破壊を目撃した');
    }
  }
  if (cutter.isPlayer) say('鐘', '鐘の縄を切った。これでは誰も鐘を鳴らせない。切れた縄は近づけば見える。');
  else if (player.mesh.position.distanceTo(bellPos) < sightRadius(player)) say('鐘', '中央の鐘のあたりで何かが動いた。');
  return true;
}

// 人狼AI（反射層）: 目標は戦略層が決め、追跡と射程内での襲撃判定は即時に実行する
function wolfAiUpdate(w, dt) {
  if (state.bellRung) return;
  w.attackCd = Math.max(0, w.attackCd - dt);
  if (state.struggle) return;
  const t = w.huntTarget;
  if (w.nightAction === 'cut-bell') {
    if (w.mesh.position.distanceTo(bellPos) < 3.4 && !state.bellRopeCut) {
      cutBellRope(w);
      w.nightAction = 'wait'; w.goal = 'hide'; w.targetPos = null; w.waypoints = [];
      requestAiTick('鐘の縄が切られた。各自の次の目標を決めること。');
    }
    return;
  }
  if (w.nightAction === 'break-in' && t) {
    if (!t.windowBroken) {
      if (w.mesh.position.distanceTo(windowFront(t)) < 1.6) {
        if (!w.wolfForm) { setWolfForm(w, true); setLantern(w, false, false); }
        breakWindow(w, t);
        w.targetPos = houseWorld(t, 1.2, 0); w.waypoints = [];
      }
      return;
    }
    // 割れた窓から侵入して室内の標的を追う
    if (t.alive && t.insideHouse === t) {
      w.targetPos = t.mesh.position.clone(); w.waypoints = [];
      if (w.wolfForm && w.mesh.position.distanceTo(t.mesh.position) < 1.55 && w.attackCd <= 0) {
        resolveAttack(w, t, w.sneaking && isBehind(w, t) ? 'silent' : 'frontal');
      }
    } else if (t.alive) {
      w.nightAction = 'hunt';
    }
    return;
  }
  if (w.nightAction === 'knock' && w.goalTarget) {
    if (w.mesh.position.distanceTo(doorFront(w.goalTarget, 3.1)) < 1.2 && !w.targetPos && !w.waypoints.length) {
      const owner = w.goalTarget;
      w.nightAction = 'wait'; w.goal = 'hide';
      knockDoor(w, owner);
    }
    return;
  }
  if (!t || !t.alive || w.nightAction !== 'hunt') return;
  if (t.insideHouse && t.insideHouse !== w.insideHouse) {
    // 家に籠った標的へは、ドア前まで行って爪でドアを壊す（2026-12-16。
    // 以前はドア前で待つだけで、AI人狼にドア破壊の挙動自体が無かった）
    const owner = t.insideHouse;
    if (w.mesh.position.distanceTo(doorFront(owner)) < 1.8 && !owner.doorOpen && !owner.doorBroken) {
      if (!w.wolfForm) { setWolfForm(w, true); setLantern(w, false, false); }
      w._clawT = (w._clawT || 0) - dt;
      if (w._clawT <= 0) { w._clawT = 1.4; clawHouseDoor(w, owner); }
      w.targetPos = null; w.waypoints = [];
    } else if (owner.doorOpen || owner.doorBroken) {
      w.targetPos = t.mesh.position.clone(); w.waypoints = [];
      if (w.wolfForm && w.mesh.position.distanceTo(t.mesh.position) < 1.55 && w.attackCd <= 0) {
        resolveAttack(w, t, w.sneaking && isBehind(w, t) ? 'silent' : 'frontal');
      }
    } else {
      setGoalTarget(w, doorFront(owner));
    }
    return;
  }
  w.targetPos = t.mesh.position.clone(); w.waypoints = [];
  if (w.wolfForm && w.mesh.position.distanceTo(t.mesh.position) < 1.55 && w.attackCd <= 0) {
    resolveAttack(w, t, w.sneaking && isBehind(w, t) ? 'silent' : 'frontal');
  }
}
function npcNightTransitions(p) {
  if (!p.alive || p.isPlayer || state.bellRung) return;
  if (p.nightAction === 'bell-run' && p.mesh.position.distanceTo(bellPos) < 3.2) { ringBell(p); return; }
  if (p.nightAction === 'knock' && p.goalTarget && p.role !== 'wolf'
      && p.mesh.position.distanceTo(doorFront(p.goalTarget, 3.1)) < 1.2 && !p.targetPos && !p.waypoints.length) {
    const owner = p.goalTarget;
    p.nightAction = 'wait'; p.goal = 'hide';
    knockDoor(p, owner);
    return;
  }
  // 帰宅: ドアを開けて中へ入り、電気を決めてベッドで寝る
  if ((p.nightAction === 'home' || p.nightAction === 'seer-home') && !p.insideHouse) {
    if (p.mesh.position.distanceTo(doorFront(p)) < 1.6) {
      setDoorOpen(p, true);
      p.waypoints = [];
      p.targetPos = p.nightAction === 'seer-home'
        ? houseWorld(p, p.tableLocal.a, p.tableLocal.b)
        : houseWorld(p, p.bedLocal.a, p.bedLocal.b);
    }
    return;
  }
  if (p.insideHouse === p && !p.sleeping) {
    if (p.houseLightPlan != null) { setHouseLight(p, p.houseLightPlan); p.houseLightPlan = null; }
    setLantern(p, false, false);
    if (p.nightAction === 'seer-home') {
      if (!p.seerDoneNight && p.seerTarget && p.seerTarget.alive
          && p.mesh.position.distanceTo(houseWorld(p, p.tableLocal.a, p.tableLocal.b)) < 1.8) {
        p.seerDoneNight = true;
        p.knowledge.push(`${p.seerTarget.name}は${p.seerTarget.role === 'wolf' ? '人狼' : '人狼ではない'}`);
        p.targetPos = houseWorld(p, p.bedLocal.a, p.bedLocal.b);
      } else if (p.seerDoneNight && !p.targetPos) {
        setDoorOpen(p, false);
        p.sleeping = true;
      }
      return;
    }
    if (p.nightAction === 'home' && !p.targetPos
        && p.mesh.position.distanceTo(houseWorld(p, p.bedLocal.a, p.bedLocal.b)) < 1.8) {
      setDoorOpen(p, false);
      p.sleeping = true;
    }
  }
  if (p.nightAction === 'flee' && !p.targetPos && !p.waypoints.length) {
    p.nightAction = 'home'; p.goal = 'go-home';
    setGoalTarget(p, doorFront(p));
  }
  if (p.nightAction === 'guard' && state.guardTarget && state.guardTarget.alive && !p.targetPos) {
    const anchor = doorFront(state.guardTarget, 4.4);
    if (p.mesh.position.distanceTo(anchor) > 6) setGoalTarget(p, anchor);
  }
}
// プレイヤーが人狼: 襲撃はFキー1つに統合（近づいただけでは襲わない）。
// 忍び足＋背後なら無音、それ以外は叫びが上がる。ドアも同じFで引っ掻く。
function playerWolfUpdate(dt) {
  player.attackCd = Math.max(0, player.attackCd - dt);
  state.lungeCd = Math.max(0, state.lungeCd - dt);
}

function nightUpdate(dt) {
  // 戦略層は非同期。判断待ち・接続失敗中でも夜の時間は止めない
  if (!state.bellRung) {
    state.aiTickTimer -= dt;
    if (state.aiTickTimer <= 0 && !state.aiBusy) { state.aiTickTimer = 7; runAiTick('時間が経った。各自の次の目標を決めること。'); }
  }
  struggleUpdate(dt);
  // ノックだけして無言で去ると信頼度が下がる
  state.pendingKnocks = state.pendingKnocks.filter((pk) => {
    const elapsed = performance.now() / 1000 - pk.at;
    if (elapsed > 7) {
      const occ = people.find((q) => q.alive && q.insideHouse === pk.owner && !q.isPlayer);
      if (occ && !state.doorChat && pk.knocker.mesh.position.distanceTo(doorFront(pk.owner)) > 7) {
        adjustTrust(occ, pk.knocker, -8, 'ノックだけして無言で去った');
      }
      return false;
    }
    return true;
  });
  for (const p of people) {
    p.captureCd = Math.max(0, p.captureCd - dt);
    p.visualTimer -= dt;
    if (p.visualTimer <= 0) { p.visualTimer = 1; visualScan(p); }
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
    p.mesh.userData.label.visible = p.alive && !isAnonWolf(p, player) && p.insideHouse === player.insideHouse
      && p.mesh.position.distanceTo(player.mesh.position) < sight;
  }
  if (Math.floor(state.nightTimer * 2) !== Math.floor((state.nightTimer + dt) * 2)) hud();
  $('nightTimerBar').style.width = `${Math.max(0, state.nightTimer / NIGHT_LENGTH) * 100}%`;
  people.filter((p) => p.alive && p.role === 'wolf' && !p.isPlayer).forEach((w) => wolfAiUpdate(w, dt));
  people.forEach(npcNightTransitions);
  // 詰まり検知: 移動目標があるのに進めていない住民は、判断層に再計画を要求する
  if (!state.bellRung && !state.aiBusy) {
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


// 朝のリフレクション（非同期。議論開始を止めない。失敗時は明示＋再試行＋エラー履歴）
async function runMorningReflection() {
  if (state.reflectionBusy || state.over) return;
  state.reflectionBusy = true;
  try {
    const reflections = await generateReflections({ ...state, people, playerName: 'あなた' });
    for (const r of reflections) {
      const pp = people.find((q) => q.name === r.name && q.alive && !q.isPlayer);
      if (!pp) continue;
      pp.morningReflection = `${r.summary || ''} 怪しいのは: ${r.suspect || ''} 今日の方針: ${r.plan || ''}`.trim();
      pp.reflection = r.suspect || pp.reflection;
      remember(pp, `朝の振り返り: ${pp.morningReflection}`, 8);
    }
    log('システム', '住民たちが昨夜を振り返った。');
  } catch (e) {
    recordAiError('朝のリフレクション', e);
    log('システム', '接続できていないため朝の振り返りを生成できなかった。再試行できる。');
    if (state.phase === 'morning') {
      button('朝の振り返りを再試行', () => runMorningReflection());
    }
  } finally {
    state.reflectionBusy = false;
  }
}

// ---------- 朝 ----------
function dawn() {
  state.day++;
  state.phase = 'morning';
  sound.setBgm('day');
  // 夜に家の中にいた場合、朝に家から出られなくなる不具合の修正: ドアの外へ出す。
  // insideHouse フラグだけでなく、実際に家の範囲内にいるかでも判定する
  // （フラグが外れたまま室内に残ると、閉じたドアと壁で閉じ込められる）。
  {
    let owner = player.insideHouse;
    if (!owner) {
      for (const o of people) {
        const l = houseLocal(o, player.mesh.position);
        if (Math.abs(l.a) < 2.7 && Math.abs(l.b) < 2.3) { owner = o; break; }
      }
    }
    if (owner) {
      player.mesh.position.copy(doorFront(owner, 3.6));
      player.insideHouse = null; player.hidden = false; state.playerHidden = false;
      player.sleeping = false;
    }
  }
  $('nightTimer').style.display = 'none';
  scene.fog.density = 0.016; moon.intensity = 1.15; hemi.intensity = 0.9;
  setSkyPreset('dawn');
  setStreetLamps(true);
  people.forEach((p) => {
    p.sleeping = false; p.sneaking = false;
    setLantern(p, false, false);
    p.mesh.userData.lantern.visible = false;
    if (p.mesh.userData.label) p.mesh.userData.label.visible = p.alive;

  });
  people.forEach((p) => {
    setWolfForm(p, false);
    p.hidden = false; p.insideHouse = null; p.mesh.visible = true;
    p.waypoints = []; p.targetPos = null;
    setDoorOpen(p, false, true);
    setHouseLight(p, true, true);
    // 割れた窓は昼の間に直される（証拠は朝の議論で使うため、振り返り後に直す想定でここで修復）
    if (p.windowBroken) setWindowBroken(p, false);
    p.doorHp = 5; if (p.doorBroken) { p.doorBroken = false; if (p.doorPivot) p.doorPivot.rotation.z = 0; setDoorOpen(p, false, true); }
  });
  setBellRopeCut(false);
  state.struggle = null; updateStruggleUi();
  state.playerHidden = false; player.hidden = false; player.mesh.visible = true;
  setPhase(`${state.day}日目・朝`);
  gatherAtHall();
  const w = checkWin();
  if (w) { endGame(w); return; }
  if (!player.alive && !state.ghost) {
    state.ghost = true;
    player.mesh.visible = false;
    say('――', 'あなたは死んだ。幽霊になった。WASDで動き回り、Spaceで浮き上がり、Shiftで沈む。壁も抜けられる。住民には干渉できない。');
    log('――', '幽霊として村を見守る。');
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
  if (state.ghost) { setTimeout(discussionRound, 3000); } else button('公民館で議論を始める', discussionRound);
  runMorningReflection();
  hud(); refreshGuide();
}


// ---------- 真相リプレイ記録 ----------
const replay = { frames: [], events: [], t: 0, timer: 0 };
function recordReplayFrame(dt) {
  if (state.over || state.phase === 'menu' || state.phase === 'prologue') return;
  replay.t += dt; replay.timer -= dt;
  if (replay.timer > 0) return;
  replay.timer = 0.5;
  replay.frames.push({
    t: replay.t, phase: state.phase, day: state.day,
    people: people.map((q) => ({ x: +q.mesh.position.x.toFixed(1), y: +q.mesh.position.y.toFixed(1), z: +q.mesh.position.z.toFixed(1), r: +q.mesh.rotation.y.toFixed(2), alive: q.alive, wolf: !!q.wolfForm, light: !!q.lanternOn })),
  });
  if (replay.frames.length > 4000) replay.frames.shift();
}
function replayEvent(text) { replay.events.push({ t: replay.t, text }); }


// ---------- マルチプレイ（キーワードマッチング、ホスト権威型） ----------
// PeerJS公開ブローカーで接続し、ゲーム状態はホストが持つ。切断しても同じキーワード＋名前で
// 再接続すれば同じ住民枠に戻れる（ホストが名前で枠を保持）。人数不足分はAI住民。
const multi = { peer: null, conns: new Map(), host: false, keyword: '', name: '', myIndex: 0, humanSlots: new Map(), statusFn: null };
function multiStatus(s) { if (multi.statusFn) multi.statusFn(s); say('マルチプレイ', s); }
function keywordId(kw) {
  let h = 0; for (const c of kw) h = ((h << 5) - h + c.charCodeAt(0)) | 0;
  return 'werewolf-village-' + Math.abs(h).toString(36);
}
function loadPeerJs() {
  return new Promise((resolve, reject) => {
    if (window.Peer) return resolve();
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
    s.onload = resolve; s.onerror = () => reject(new Error('接続用ライブラリを読み込めなかった'));
    document.head.appendChild(s);
  });
}
async function startMultiplayer({ host, name, keyword, status, onStart }) {
  multi.host = host; multi.name = name; multi.keyword = keyword; multi.statusFn = status;
  status('接続中…');
  try { await loadPeerJs(); } catch (e) { status(e.message); return; }
  const roomId = keywordId(keyword);
  if (host) {
    player.name = name;
    multi.peer = new window.Peer(roomId, { debug: 0 });
    multi.peer.on('open', () => { status(`部屋を作った。キーワード「${keyword}」を伝えて、入ってきた人と一緒に始まる。先に始めても、途中参加できる。`); onStart(); startMultiSync(); });
    multi.peer.on('error', (e) => {
      if (e.type === 'unavailable-id') status('そのキーワードの部屋は既にある。「部屋に入る」から入ってください。');
      else status('接続エラー: ' + e.type);
    });
    multi.peer.on('connection', (conn) => setupGuestConn(conn));
  } else {
    multi.peer = new window.Peer({ debug: 0 });
    multi.peer.on('open', () => connectToHost(roomId, onStart));
    multi.peer.on('error', (e) => status('接続エラー: ' + e.type + '。再接続を試みる…'));
    multi.peer.on('disconnected', () => { status('切断された。再接続中…'); try { multi.peer.reconnect(); } catch (e) {} });
  }
}
function connectToHost(roomId, onStart) {
  const conn = multi.peer.connect(roomId, { reliable: true, metadata: { name: multi.name } });
  multi.hostConn = conn;
  let started = false;
  conn.on('open', () => {
    multiStatus('部屋に入った。ホストの村と同期中…');
    conn.send({ type: 'hello', name: multi.name });
    if (!started) { started = true; onStart(); }
    startMultiSync();
  });
  conn.on('data', (msg) => handleHostMessage(msg));
  conn.on('close', () => {
    multiStatus('ホストとの接続が切れた。5秒後に再接続する（同じ名前で枠に戻れる）。');
    setTimeout(() => { if (!multi.host) connectToHost(roomId, () => {}); }, 5000);
  });
  conn.on('error', () => multiStatus('接続エラー。再接続を待つ…'));
}
function setupGuestConn(conn) {
  conn.on('data', (msg) => {
    if (msg.type === 'hello') {
      // 名前で枠を保持: 再接続なら同じ住民に戻す
      let idx = multi.humanSlots.get(msg.name);
      if (idx == null) {
        idx = people.findIndex((q, i) => i > 0 && ![...multi.humanSlots.values()].includes(i));
        if (idx < 0) { conn.send({ type: 'full' }); return; }
        multi.humanSlots.set(msg.name, idx);
        people[idx].name = msg.name;
        people[idx].humanControlled = true;
      }
      multi.conns.set(idx, conn);
      conn.send({ type: 'assign', index: idx, role: people[idx].role, names: people.map((q) => q.name) });
      say('マルチプレイ', `${msg.name}が村に入った。`);
      log('マルチプレイ', `${msg.name}が参加した（${multi.humanSlots.size + 1}人）`);
    } else if (msg.type === 'move') {
      const idx = [...multi.conns.entries()].find(([, c]) => c === conn)?.[0];
      if (idx != null && people[idx].alive) {
        people[idx].mesh.position.set(msg.x, msg.y || 0, msg.z);
        people[idx].mesh.rotation.y = msg.r;
        people[idx].targetPos = null;
        updateInside(people[idx]);
      }
    } else if (msg.type === 'chat') {
      const idx = [...multi.conns.entries()].find(([, c]) => c === conn)?.[0];
      if (idx != null) {
        log(people[idx].name, msg.text);
        state.history.push(`${people[idx].name}: ${msg.text}`);
        broadcastMulti({ type: 'chat', name: people[idx].name, text: msg.text });
      }
    } else if (msg.type === 'vote') {
      const idx = [...multi.conns.entries()].find(([, c]) => c === conn)?.[0];
      if (idx != null) { state.votes[people[idx].name] = msg.target; say('公民館', `${people[idx].name}が投票した。`); }
    } else if (msg.type === 'ping') {
      conn.send({ type: 'pong' });
    }
  });
  conn.on('close', () => {
    const idx = [...multi.conns.entries()].find(([, c]) => c === conn)?.[0];
    if (idx != null) { multi.conns.delete(idx); say('マルチプレイ', `${people[idx].name}との接続が切れた。同じ名前で戻れば枠に戻れる。AIが代わりに動く。`); }
  });
}
function broadcastMulti(msg) { for (const c of multi.conns.values()) { try { c.send(msg); } catch (e) {} } }
function handleHostMessage(msg) {
  if (msg.type === 'assign') {
    multi.myIndex = msg.index;
    player.role = msg.role;
    player.name = multi.name;
    msg.names.forEach((n, i) => { const j = i === 0 ? msg.index : i === msg.index ? 0 : i; people[j].name = n; });
    state.multiGuest = true;
    say('マルチプレイ', `あなたの役職は「${ROLE_JP[msg.role]}」。ホストの村で一緒に遊ぶ。`);
  } else if (msg.type === 'snapshot') {
    state.day = msg.day;
    if (msg.phase && msg.phase !== state.phase && !['menu', 'prologue', 'card'].includes(state.phase)) {
      state.phase = msg.phase; refreshGuide(); hud();
    }
    msg.people.forEach((s, i) => {
      const j = i === 0 ? multi.myIndex : i === multi.myIndex ? 0 : i;
      const q = people[j];
      if (j === 0) { if (!s.alive && player.alive) kill(player, '死んだ'); return; }
      q.mesh.position.set(s.x, s.alive ? 0 : 0.45, s.z);
      q.mesh.rotation.y = s.r;
      q.mesh.rotation.x = s.alive ? 0 : Math.PI / 2;
      if (q.alive !== s.alive) { q.alive = s.alive; }
      if (!!q.wolfForm !== s.wolf) setWolfForm(q, s.wolf);
      setLantern(q, s.light, false);
    });
  } else if (msg.type === 'chat') {
    if (msg.name !== multi.name) { log(msg.name, msg.text); state.history.push(`${msg.name}: ${msg.text}`); }
  } else if (msg.type === 'full') {
    multiStatus('部屋が満員だった。');
  }
}
function startMultiSync() {
  if (multi.syncTimer) return;
  multi.syncTimer = setInterval(() => {
    if (multi.host) {
      broadcastMulti({
        type: 'snapshot', day: state.day, phase: state.phase,
        people: people.map((q) => ({ x: +q.mesh.position.x.toFixed(1), z: +q.mesh.position.z.toFixed(1), r: +q.mesh.rotation.y.toFixed(2), alive: q.alive, wolf: !!q.wolfForm, light: !!q.lanternOn })),
      });
    } else if (multi.hostConn && multi.hostConn.open) {
      multi.hostConn.send({ type: 'move', x: +player.mesh.position.x.toFixed(1), y: +player.mesh.position.y.toFixed(1), z: +player.mesh.position.z.toFixed(1), r: +player.mesh.rotation.y.toFixed(2) });
      multi.hostConn.send({ type: 'ping' });
    }
  }, 200);
}

// ---------- 練習場（2026-12-18ユーザー指示。タイトルメニューから入る） ----------
// 本編と切り離した安全な空間。AI住民・勝敗・時間制限なし。各挙動を1つずつ試せる。
const practice = { dummy: null, done: new Set(), saved: null, lookAcc: 0, lastYaw: 0, lastPitch: 0 };
const PRACTICE_ITEMS = [
  { id: 'look',    touch: '見回す — 画面をスワイプ',        pc: '見回す — ドラッグ' },
  { id: 'walk',    touch: '歩く — 左下スティック',          pc: '歩く — WASD' },
  { id: 'dash',    touch: '走る — スティック深押し／ダブルタップ', pc: '走る — Shift＋WASD' },
  { id: 'jump',    touch: 'ジャンプ — 上フリック（歩きながら可）', pc: 'ジャンプ — Space（歩きながら可）' },
  { id: 'sneak',   touch: '忍び足 — 下フリック／忍び足ボタン', pc: '忍び足 — C' },
  { id: 'talk',    touch: '話しかける — 相手を見て「話す」ボタン', pc: '話しかける — 相手を見て T' },
  { id: 'action',  touch: '行動 — 鐘を見て「行動」ボタン／ダブルタップ', pc: '行動 — 鐘を見て E' },
  { id: 'lantern', touch: '明かり — 「明かり」ボタン',       pc: '明かり — L' },
];
function practiceGuideEl() {
  let el = document.getElementById('practiceGuide');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'practiceGuide';
  // 左側の小さい一覧。中央と右下は塞がない（v4のUI方針）
  el.style.cssText = 'position:fixed;left:calc(8px + env(safe-area-inset-left,0px));top:calc(118px + env(safe-area-inset-top,0px));z-index:25;'
    + 'background:rgba(10,13,22,.55);border:1px solid rgba(255,255,255,.16);border-radius:12px;padding:8px 11px 9px;'
    + 'backdrop-filter:blur(5px);max-width:min(258px,68vw);box-sizing:border-box;color:#f2ecdc;font-family:var(--font)';
  document.body.appendChild(el);
  return el;
}
function renderPracticeGuide() {
  const el = practiceGuideEl();
  const rows = PRACTICE_ITEMS.map((it) => {
    const done = practice.done.has(it.id);
    return `<div style="display:flex;gap:6px;align-items:baseline;font-size:${isTouchDevice ? 11 : 12.5}px;line-height:1.75;${done ? 'color:#8de969' : 'color:rgba(242,236,220,.92)'}">`
      + `<span style="flex:0 0 13px;text-align:center">${done ? '✓' : '・'}</span><span>${isTouchDevice ? it.touch : it.pc}</span></div>`;
  }).join('');
  const allDone = practice.done.size >= PRACTICE_ITEMS.length;
  el.innerHTML = `<div style="font-size:${isTouchDevice ? 11 : 12.5}px;font-weight:800;letter-spacing:.14em;color:#ffd97a;margin-bottom:3px">練習場${allDone ? '（全部できた）' : ''}</div>`
    + rows
    + `<button id="practiceExit" style="margin-top:7px;padding:${isTouchDevice ? '8px 14px' : '6px 14px'};font-size:12px;min-height:${isTouchDevice ? 38 : 0}px">メニューへ戻る</button>`;
  $('practiceExit').onclick = () => exitPractice();
}
function practiceMark(id) {
  if (state.phase !== 'practice' || practice.done.has(id)) return;
  practice.done.add(id);
  renderPracticeGuide();
}
function practiceTick(dt) {
  // 見回し達成: 視点の累積移動量
  let dy = camYaw - practice.lastYaw;
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  practice.lookAcc += Math.abs(dy) + Math.abs(camPitch - practice.lastPitch);
  practice.lastYaw = camYaw; practice.lastPitch = camPitch;
  if (practice.lookAcc > 0.9) practiceMark('look');
}
function startPractice() {
  state.phase = 'practice';
  practice.done = new Set();
  practice.lookAcc = 0;
  practice.saved = {
    playerPos: player.mesh.position.clone(), playerRot: player.mesh.rotation.y,
    camYaw, camPitch,
    npcs: people.filter((p) => !p.isPlayer).map((p) => ({ p, pos: p.mesh.position.clone(), rot: p.mesh.rotation.y, visible: p.mesh.visible })),
    light: { sky: { ...skyState }, fog: scene.fog.density, moon: moon.intensity, hemi: hemi.intensity },
  };
  setSkyPreset('day'); scene.fog.density = 0.010; moon.intensity = 1.5; hemi.intensity = 1.2;
  // 相手役1人だけ残し、他は隠す。AIは動かさない
  practice.dummy = people[1];
  for (const p of people) {
    if (p.isPlayer) continue;
    p.targetPos = null; p.waypoints = [];
    p.mesh.visible = p === practice.dummy;
  }
  practice.dummy.mesh.position.set(1.8, 0, 7);
  practice.dummy.mesh.rotation.y = Math.atan2(0 - 1.8, 12 - 7);
  practice.dummy.prevPos.copy(practice.dummy.mesh.position);
  if (practice.dummy.mesh.userData.label) practice.dummy.mesh.userData.label.visible = true;
  player.mesh.position.set(0, 0, 12);
  player.prevPos.copy(player.mesh.position);
  player._airY = 0; player._jumpV = 0;
  player.sneaking = false;
  setLantern(player, false, false);
  camYaw = 0; camPitch = 0;
  practice.lastYaw = 0; practice.lastPitch = 0;
  stamina = 1;
  sound.setBgm('day');
  setPhase('練習場');
  controls('');
  practiceGuideEl().style.display = 'block';
  renderPracticeGuide();
  hud(); refreshGuide(); refreshTouchButtons();
  say('練習場', '左の項目を1つずつ試してみよう。正面に練習相手、中央に鐘がある。');
}
function exitPractice() {
  if (state.phase !== 'practice') return;
  const s = practice.saved;
  if (s) {
    player.mesh.position.copy(s.playerPos);
    player.mesh.rotation.y = s.playerRot;
    player.prevPos.copy(player.mesh.position);
    camYaw = s.camYaw; camPitch = s.camPitch;
    for (const n of s.npcs) {
      n.p.mesh.position.copy(n.pos);
      n.p.mesh.rotation.y = n.rot;
      n.p.mesh.visible = n.visible;
      n.p.prevPos.copy(n.pos);
    }
    if (s.light) { setSky(s.light.sky.top, s.light.sky.horizon); scene.fog.density = s.light.fog; moon.intensity = s.light.moon; hemi.intensity = s.light.hemi; }
  }
  player._airY = 0; player._jumpV = 0;
  player.sneaking = false;
  setLantern(player, false, false);
  practice.dummy = null;
  practiceGuideEl().style.display = 'none';
  $('dialogue').classList.add('dlgHidden');
  controls('');
  showMenu();
  hud(); refreshGuide(); refreshTouchButtons();
}

// ---------- タイトルメニューとプロローグ ----------
function overlayDiv(id, html) {
  let el = document.getElementById(id);
  if (!el) { el = document.createElement('div'); el.id = id; document.body.appendChild(el); }
  el.innerHTML = html; el.style.display = 'flex';
  return el;
}
const MENU_CSS = 'position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(4,6,12,.72);backdrop-filter:blur(4px);color:#f2ecdc;font-family:sans-serif;text-align:center;padding:20px';
const MENU_BTN = 'min-width:260px;padding:14px 22px;font-size:17px;border-radius:10px;border:1px solid rgba(255,217,122,.5);background:rgba(20,26,40,.92);color:#f2ecdc;cursor:pointer';
const PROLOGUE_CLIPS = [
  {
    src: './assets/prologue/prologue1-web.mp4',
    subs: [
      { at: 0, text: '山あいの小さな村。霧が濃く、夜は明かりの範囲しか見えない。' },
      { at: 5, text: '人々は明かりを頼りに暮らし、夜の闇に怯えていた。' },
    ],
  },
  {
    src: './assets/prologue/prologue2-web.mp4',
    subs: [
      { at: 0, text: '住民は9人。昼は公民館で議論し、夜は各自の家へ帰る。' },
      { at: 5, text: '占い師は夜、自分の家に籠って占う。結果は確かだが、名乗る者が本物とは限らない。' },
    ],
  },
  {
    src: './assets/prologue/prologue3-web.mp4',
    subs: [
      { at: 0, text: '数日前から、家畜が襲われるようになった。人の仕業ではない、という噂が流れている。' },
      { at: 5, text: '人狼が、この村に紛れ込んでいる。あなたは旅人として村に着いた。' },
    ],
  },
];
const _prologuePreload = new Map();
// Published build ships clips as <name>.mp4.b64 (text-only push path);
// locally the plain .mp4 is used as fallback.
const _prologueUrlCache = new Map();
function resolvePrologueUrl(src) {
  if (_prologueUrlCache.has(src)) return _prologueUrlCache.get(src);
  const p = (async () => {
    try {
      const res = await fetch(`${src}.b64`);
      if (res.ok) {
        const bin = atob((await res.text()).trim());
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
      }
    } catch (_) { /* fall back to plain mp4 */ }
    return src;
  })();
  _prologueUrlCache.set(src, p);
  return p;
}
function preloadPrologueClip(src) {
  if (!src || _prologuePreload.has(src)) return;
  const v = document.createElement('video');
  v.preload = 'auto';
  v.muted = true;
  _prologuePreload.set(src, v);
  resolvePrologueUrl(src).then((url) => { v.src = url; }).catch(() => {});
}
function showMenu() {
  state.phase = 'menu';
  sound.setBgm('day');
  preloadPrologueClip(PROLOGUE_CLIPS[0].src);
  const el = overlayDiv('titleMenu', `
    <div style="font-size:15px;letter-spacing:.35em;color:#ffd97a">霧の村</div>
    <div style="font-size:42px;font-weight:700">人狼の村</div>
    <div style="opacity:.85;max-width:520px;line-height:1.7">夜は実際に村を歩き、明かりの範囲だけが見える。<br>目撃したことだけが、翌朝の議論の材料になる。</div>
    <button id="menuSingle" style="${MENU_BTN}">シングルプレイ</button>
    <button id="menuMulti" style="${MENU_BTN}">マルチプレイ（キーワード）</button>
    <button id="menuPractice" style="${MENU_BTN}">練習場（操作の練習）</button>
    <button id="menuSettings" style="${MENU_BTN}">設定</button>`);
  el.style.cssText = MENU_CSS;
  $('menuSingle').onclick = () => { sound.unlock(); el.style.display = 'none'; playPrologue(() => showRoleCard()); };
  $('menuMulti').onclick = () => { sound.unlock(); showMultiMenu(el); };
  $('menuPractice').onclick = () => { sound.unlock(); el.style.display = 'none'; startPractice(); };
  $('menuSettings').onclick = () => { sound.unlock(); openSettings(true); };
}
function showMultiMenu(el) {
  el.innerHTML = `
    <div style="font-size:28px;font-weight:700">マルチプレイ</div>
    <div style="opacity:.85;line-height:1.7">同じキーワードを入れた人同士で同じ村に入る。<br>人数が足りない分はAI住民が補う。</div>
    <input id="multiName" placeholder="あなたの名前" maxlength="12" style="padding:12px 16px;font-size:16px;border-radius:8px;border:1px solid #888;background:#101624;color:#f2ecdc;text-align:center">
    <input id="multiKeyword" placeholder="キーワード（合言葉）" maxlength="24" style="padding:12px 16px;font-size:16px;border-radius:8px;border:1px solid #888;background:#101624;color:#f2ecdc;text-align:center">
    <button id="multiHost" style="${MENU_BTN}">このキーワードで部屋を作る</button>
    <button id="multiJoin" style="${MENU_BTN}">このキーワードの部屋に入る</button>
    <div id="multiStatus" style="min-height:24px;color:#ffd97a"></div>
    <button id="multiBack" style="${MENU_BTN}">戻る</button>`;
  $('multiBack').onclick = showMenu;
  const start = (host) => {
    const name = $('multiName').value.trim() || '旅人';
    const kw = $('multiKeyword').value.trim();
    if (!kw) { $('multiStatus').textContent = 'キーワードを入れてください'; return; }
    startMultiplayer({ host, name, keyword: kw, status: (s) => { const n = $('multiStatus'); if (n) n.textContent = s; },
      onStart: () => { el.style.display = 'none'; playPrologue(() => showRoleCard()); } });
  };
  $('multiHost').onclick = () => start(true);
  $('multiJoin').onclick = () => start(false);
}
function playPrologue3D(done) {
  state.phase = 'prologue';
  const seerP = people.find((q) => q.role === 'seer') || people[1];
  const wolfP = people.find((q) => q.role === 'wolf') || people[2];
  const cuts = [
    { pos: new THREE.Vector3(26, 14, 30), look: new THREE.Vector3(0, 1, 0), text: '山あいの小さな村。霧が濃く、夜は明かりの範囲しか見えない。', bgm: 'day' },
    { pos: hallPos.clone().add(new THREE.Vector3(10, 4, 14)), look: hallPos.clone().setY(2), text: '住民は9人。昼は公民館で議論し、夜は各自の家へ帰る。', bgm: 'day' },
    { pos: seerP.home.clone().add(new THREE.Vector3(7, 3.5, 9)), look: seerP.home.clone().setY(1.5), text: '占い師は夜、自分の家に籠って占う。結果は確かだが、名乗る者が本物とは限らない。', bgm: 'discussion' },
    { pos: wolfP.home.clone().add(new THREE.Vector3(-9, 3, 12)), look: wolfP.home.clone().setY(1.5), text: '数日前から、家畜が襲われるようになった。人の仕業ではない、という噂が流れている。', bgm: 'night' },
    { pos: new THREE.Vector3(-20, 6, -24), look: new THREE.Vector3(0, 2, 0), text: '人狼が、この村に紛れ込んでいる。あなたは旅人として村に着いた。', bgm: 'night' },
  ];
  let i = 0, timer = null;
  const el = overlayDiv('prologueUi', `
    <div id="prologueText" style="position:fixed;left:50%;bottom:9%;transform:translateX(-50%);max-width:760px;width:92vw;padding:16px 22px;background:rgba(4,6,12,.78);border-radius:12px;font-size:19px;line-height:1.8;color:#f2ecdc;text-align:center"></div>
    <button id="prologueSkip" style="position:fixed;right:18px;bottom:18px;padding:10px 18px;border-radius:8px;border:1px solid rgba(255,255,255,.4);background:rgba(10,14,24,.8);color:#f2ecdc;cursor:pointer">スキップ</button>`);
  el.style.cssText = 'position:fixed;inset:0;z-index:85;background:transparent;cursor:pointer';
  const finish = () => { clearTimeout(timer); state.cutCam = null; el.style.display = 'none'; done(); };
  const next = () => {
    if (i >= cuts.length) { finish(); return; }
    const c = cuts[i++];
    state.cutCam = { pos: c.pos, look: c.look };
    sound.setBgm(c.bgm);
    $('prologueText').textContent = c.text;
    clearTimeout(timer); timer = setTimeout(next, 4600);
  };
  el.onclick = next;
  $('prologueSkip').onclick = (e) => { e.stopPropagation(); finish(); };
  next();
}
function playPrologue(done, opts = {}) {
  state.phase = 'prologue';
  if (opts.force3d) { playPrologue3D(done); return; }
  const clips = opts.clips || PROLOGUE_CLIPS;
  const el = overlayDiv('prologueUi', `
    <video id="prologueVideo" playsinline preload="auto" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000"></video>
    <div id="prologueText" style="position:fixed;left:50%;bottom:9%;transform:translateX(-50%);max-width:760px;width:92vw;padding:16px 22px;background:rgba(4,6,12,.78);border-radius:12px;font-size:19px;line-height:1.8;color:#f2ecdc;text-align:center;z-index:2;pointer-events:none"></div>
    <div style="position:fixed;left:18px;bottom:22px;font-size:12px;color:rgba(242,236,220,.65);z-index:2;pointer-events:none">クリックで次へ</div>
    <button id="prologueSkip" style="position:fixed;right:18px;bottom:18px;padding:10px 18px;border-radius:8px;border:1px solid rgba(255,255,255,.4);background:rgba(10,14,24,.8);color:#f2ecdc;cursor:pointer;z-index:3">スキップ</button>`);
  el.style.cssText = 'position:fixed;inset:0;z-index:85;background:#000;cursor:pointer';
  const vid = $('prologueVideo');
  state.prologueVideo = true;
  let finished = false, idx = 0, loadTimer = null, stallTimer = null;
  sound.setBgm('none');
  const cleanupVideo = () => {
    clearTimeout(loadTimer); clearTimeout(stallTimer);
    if (!vid) return;
    vid.onended = vid.onerror = vid.ontimeupdate = vid.oncanplay = null;
    try { vid.pause(); vid.removeAttribute('src'); vid.load(); } catch (_) {}
  };
  const finish = () => {
    if (finished) return;
    finished = true;
    state.prologueVideo = false;
    cleanupVideo();
    state.cutCam = null;
    el.style.display = 'none';
    done();
  };
  const fallback3d = (why) => { console.warn('[prologue] fallback3d', why || '');
    if (finished) return;
    finished = true;
    state.prologueVideo = false;
    cleanupVideo();
    playPrologue3D(done);
  };
  const playClip = (nextIdx) => {
    if (finished) return;
    if (nextIdx >= clips.length) { finish(); return; }
    idx = nextIdx + 1;
    const clip = clips[nextIdx];
    const nextClip = clips[nextIdx + 1];
    if (nextClip) preloadPrologueClip(nextClip.src);
    clearTimeout(loadTimer); clearTimeout(stallTimer);
    const box = $('prologueText');
    if (box) box.textContent = clip.subs[0]?.text || '';
    const vol = Math.max(0, Math.min(1, sound.settings?.bgmVolume ?? 0.55));
    vid.volume = vol;
    vid.muted = vol === 0;
    vid.oncanplay = () => { clearTimeout(loadTimer); };
    vid.onerror = () => { fallback3d('video-error '+(vid.error?vid.error.code:'')); };
    vid.ontimeupdate = () => {
      const t = vid.currentTime || 0;
      let txt = clip.subs[0]?.text || '';
      for (const s of clip.subs) if (t >= s.at) txt = s.text;
      const b = $('prologueText');
      if (b && b.textContent !== txt) b.textContent = txt;
    };
    vid.onended = () => playClip(idx);
    loadTimer = setTimeout(() => { if (!finished && vid.readyState < 2) fallback3d('load-timeout rs='+vid.readyState); }, 12000);
    stallTimer = setTimeout(() => { if (!finished && idx === nextIdx + 1) playClip(idx); }, 15000);
    resolvePrologueUrl(clip.src).then((url) => {
      if (finished || idx !== nextIdx + 1) return;
      vid.src = url;
      startPlayback();
    }).catch(() => { if (!finished) fallback3d(); });
    const startPlayback = () => {
    const p = vid.play();
    if (p && p.catch) {
      p.catch((err) => {
        if (finished) return;
        if (!vid.muted && err && (err.name === 'NotAllowedError' || String(err).includes('NotAllowedError'))) {
          vid.muted = true;
          const p2 = vid.play();
          if (p2 && p2.catch) p2.catch((e2) => fallback3d('muted-play-reject '+(e2&&e2.name)));
        } else {
          fallback3d('play-reject '+(err&&err.name));
        }
      });
    }
    };
  };
  el.onclick = () => playClip(idx);
  $('prologueSkip').onclick = (e) => { e.stopPropagation(); finish(); };
  playClip(0);
}

// ---------- 決着シーンと真相リプレイ ----------
// エンディングムービー（村勝利／人狼勝利の2本、2026-12-15生成）。
// プロローグと同じく公開版は .mp4.b64 から読み、失敗したら3Dシーンのまま進む。
function playEndingVideo(winner, done) {
  const src = winner === 'village' ? './assets/ending/ending-village-web.mp4' : './assets/ending/ending-wolf-web.mp4';
  const subs = winner === 'village'
    ? [{ at: 0, text: '人狼はすべて倒れた。' }, { at: 5, text: '村に、朝が戻った。' }]
    : [{ at: 0, text: '人狼の数が、村人を上回った。' }, { at: 5, text: '村は、闇に沈んだ。' }];
  const el = overlayDiv('endingUi', `
    <video id="endingVideo" playsinline preload="auto" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000"></video>
    <div id="endingText" style="position:fixed;left:50%;bottom:9%;transform:translateX(-50%);max-width:760px;width:92vw;padding:16px 22px;background:rgba(4,6,12,.78);border-radius:12px;font-size:19px;line-height:1.8;color:#f2ecdc;text-align:center;z-index:2;pointer-events:none"></div>
    <button id="endingSkip" style="position:fixed;right:18px;bottom:18px;padding:10px 18px;border-radius:8px;border:1px solid rgba(255,255,255,.4);background:rgba(10,14,24,.8);color:#f2ecdc;cursor:pointer;z-index:3">スキップ</button>`);
  el.style.cssText = 'position:fixed;inset:0;z-index:95;background:#000';
  const vid = $('endingVideo');
  let finished = false;
  const finish = () => { if (finished) return; finished = true; el.style.display = 'none'; done(); };
  $('endingSkip').onclick = (e) => { e.stopPropagation(); finish(); };
  vid.addEventListener('timeupdate', () => {
    const cur = [...subs].reverse().find((s) => vid.currentTime >= s.at);
    if (cur) $('endingText').textContent = cur.text;
  });
  vid.addEventListener('ended', finish);
  vid.addEventListener('error', finish);
  resolvePrologueUrl(src).then((url) => { vid.src = url; return vid.play(); }).catch(finish);
  setTimeout(finish, 16000); // 読み込み失敗時の保険
}
function playEndingScene(winner) {
  const alive = people.filter((q) => q.alive);
  if (winner === 'village') {
    setSkyPreset('day'); scene.fog.density = 0.008; moon.intensity = 1.6; hemi.intensity = 1.3;
    alive.forEach((q, i) => {
      const ang = (i / Math.max(1, alive.length)) * Math.PI * 2;
      setGoalTarget(q, new THREE.Vector3(hallPos.x + Math.sin(ang) * 5, 0, hallPos.z + Math.cos(ang) * 5 + 6)); q.pace = 'dash';
    });
    state.cutCam = { pos: hallPos.clone().add(new THREE.Vector3(12, 7, 20)), look: hallPos.clone().setY(1.5) };
    say('――', '人狼はすべて倒れた。住民が公民館前に集まり、安堵の声が上がる。村に朝が戻った。');
  } else {
    const wolves = alive.filter((q) => q.role === 'wolf');
    const rest = alive.filter((q) => q.role !== 'wolf');
    wolves.forEach((w) => setWolfForm(w, true));
    rest.forEach((q) => { setGoalTarget(q, q.home.clone()); q.pace = 'dash'; q.nightAction = 'flee'; });
    wolves.forEach((w, i) => { const prey = rest[i % Math.max(1, rest.length)]; if (prey) { w.targetPos = prey.mesh.position.clone(); w.waypoints = []; w.pace = 'dash'; } });
    state.cutCam = { pos: new THREE.Vector3(18, 10, 24), look: new THREE.Vector3(0, 1, 0) };
    say('――', '人狼が正体をむき出しにした。残りの住民を追いかけ、村は闇に沈んでいく。');
    let dark = 0;
    const iv = setInterval(() => {
      dark += 0.08;
      scene.fog.density = 0.016 + dark * 0.05;
      moon.intensity = Math.max(0.05, 1.15 - dark);
      hemi.intensity = Math.max(0.03, 0.9 - dark);
      setSkyLerp('dawn', 'night', Math.min(1, dark));
      if (dark >= 1) clearInterval(iv);
    }, 300);
  }
}
function startReplay() {
  if (!replay.frames.length) { say('真相', '記録が残っていない。'); return; }
  state.phase = 'replay';
  let idx = 0, playing = true, speed = 2, follow = -1, evIdx = 0;
  const el = overlayDiv('replayUi', `
    <div style="position:fixed;left:50%;top:16px;transform:translateX(-50%);padding:10px 20px;background:rgba(4,6,12,.8);border-radius:10px;color:#f2ecdc;font-size:17px">真相 <span id="replayClock"></span></div>
    <div id="replayEvent" style="position:fixed;left:50%;bottom:110px;transform:translateX(-50%);max-width:760px;width:92vw;padding:12px 18px;background:rgba(4,6,12,.78);border-radius:10px;color:#ffd97a;font-size:16px;text-align:center"></div>
    <div style="position:fixed;left:50%;bottom:24px;transform:translateX(-50%);display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:96vw">
      <button id="rpPlay" style="${MENU_BTN};min-width:110px;padding:10px">一時停止</button>
      <button id="rpSpeed" style="${MENU_BTN};min-width:110px;padding:10px">速度 x2</button>
      <button id="rpView" style="${MENU_BTN};min-width:170px;padding:10px">視点: 俯瞰</button>
      <button id="rpExit" style="${MENU_BTN};min-width:110px;padding:10px">終わる</button>
    </div>`);
  el.style.cssText = 'position:fixed;inset:0;z-index:85;background:transparent;pointer-events:none';
  el.querySelectorAll('button').forEach((b) => { b.style.pointerEvents = 'auto'; });
  people.forEach((q) => { q.mesh.visible = true; if (q.mesh.userData.label) q.mesh.userData.label.visible = true; });
  const iv = setInterval(() => {
    if (!playing) return;
    idx = Math.min(replay.frames.length - 1, idx + speed);
    const fr = replay.frames[idx];
    fr.people.forEach((s, i) => {
      const q = people[i];
      q.mesh.position.set(s.x, s.alive ? s.y : 0.45, s.z);
      q.mesh.rotation.y = s.r;
      q.mesh.rotation.x = s.alive ? 0 : Math.PI / 2;
      if (!!q.wolfForm !== s.wolf) setWolfForm(q, s.wolf);
    });
    $('replayClock').textContent = `${fr.day}日目 ${{ night: '夜', discussion: '議論', vote: '投票', morning: '朝', emergency: '緊急議論', intro: '夕方' }[fr.phase] || ''} ${Math.floor(fr.t / 60)}:${String(Math.floor(fr.t % 60)).padStart(2, '0')}`;
    while (evIdx < replay.events.length && replay.events[evIdx].t <= fr.t) {
      $('replayEvent').textContent = replay.events[evIdx].text; evIdx++;
    }
    if (follow >= 0) {
      const q = people[follow];
      const back = new THREE.Vector3(Math.sin(q.mesh.rotation.y), 0, Math.cos(q.mesh.rotation.y)).multiplyScalar(-6);
      state.cutCam = { pos: q.mesh.position.clone().add(back).add(new THREE.Vector3(0, 3.4, 0)), look: q.mesh.position.clone().setY(1.6) };
    } else {
      state.cutCam = { pos: new THREE.Vector3(24, 26, 30), look: new THREE.Vector3(0, 0, -4) };
    }
    if (idx >= replay.frames.length - 1) { playing = false; $('rpPlay').textContent = '最初から'; }
  }, 500);
  $('rpPlay').onclick = () => {
    if (idx >= replay.frames.length - 1) { idx = 0; evIdx = 0; playing = true; $('rpPlay').textContent = '一時停止'; return; }
    playing = !playing; $('rpPlay').textContent = playing ? '一時停止' : '再生';
  };
  $('rpSpeed').onclick = () => { speed = speed >= 8 ? 1 : speed * 2; $('rpSpeed').textContent = `速度 x${speed}`; };
  $('rpView').onclick = () => {
    follow = follow + 1 >= people.length ? -1 : follow + 1;
    $('rpView').textContent = follow < 0 ? '視点: 俯瞰' : `視点: ${people[follow].isPlayer ? 'あなた' : people[follow].name}（${ROLE_JP[people[follow].role]}）`;
  };
  $('rpExit').onclick = () => { clearInterval(iv); el.style.display = 'none'; state.cutCam = null; state.phase = 'end'; };
}

// ---------- 導入 ----------
function intro() {
  state.phase = 'intro';
  sound.setBgm('day');
  setPhase('1日目・夕方');
  hud();
  say('霧の村', '1日目の夕方。夜を迎えるか、村を見て回る。');
  log('村の掟', '1日目の夜は処刑なし。夜は役職の行動を自分の足で行い、翌朝に犠牲者を発表してから公民館で議論・投票する。人狼は夜に何回でも出撃できる。');
  controls('');
  prefetchNightActions();
  button('1日目の夜を迎える', startNight);
  button('村を歩いてみる', () => { say('村', '近くの人に話しかけられる。準備ができたら夜へ。'); controls(''); button('1日目の夜を迎える', startNight); });
  refreshGuide();
}
setupTouchUi();
showMenu();

// QA用フック
window.__WEREWOLF__ = { people, player, state, setRecordOpen, refreshAbilities, abilityDefs, drawMinimap, remember, discussionRound, votePhase, startNight, dawn, showRoleCard, intro, setLantern, sightRadius, noiseRadiusOf, noiseUpdate, onAction, onRoleAction, assignNightBehavior, npcNightTransitions, ringBell, bellPos, NIGHT_LENGTH, setWolfForm, startEmergencyDiscussion, tryTalkNearby, sendChat, refreshGuide, getCam: () => ({ camYaw, camPitch }), routeTo, setGoalTarget, moveNpc, houseContaining, doorFront, houseWorld, refreshTouchButtons, touchText, getJoy: () => ({ ...joy, dash: joyDash }),
  playerContext, houseLocal, houseWorld, doorFront, windowFront, setHouseLight, setWindowBroken, setDoorOpen, setBellRopeCut,
  knockDoor, breakWindow, cutBellRope, resolveAttack, clawHouseDoor, wallBlocked, strugglePress, endStruggle, isBehind, visualScan, maybeCapture,
  soundEvent, updateInside, applyAiActions, prefetchNightActions, joy, pressKey, getNightPrefetch: () => nightPrefetch, adjustTrust, evaluateDoor, sendDoorChat, startDoorChatAsKnocker, startDoorChatAsOccupant, claimedNameOf, runAiTick, runMorningReflection, recordAiError, aiErrors, aiErrorText, showAiErrors,
  sound, openSettings, assetsReady, playPrologue, movePlayer, moveNpc, keys, isAnonWolf, seenName, recordWitnesses,
  setCam: (y, p2) => { camYaw = y; if (p2 != null) camPitch = p2; }, scene, camera, renderer, startPractice, exitPractice, practice, setSkyPreset };

// ---------- ループ ----------
const clock = new THREE.Clock();
const camPos = new THREE.Vector3(0, 8, 20);
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  recordReplayFrame(dt);
  movePlayer(dt);
  if (state.phase !== 'practice') people.filter((p) => !p.isPlayer).forEach((p) => moveNpc(p, dt));
  if (state.phase === 'night' && !state.over) nightUpdate(dt);
  people.forEach((p) => animatePerson(p, dt, t));
  if (state.phase === 'practice') practiceTick(dt);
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
      : player.insideHouse && player.insideHouse.houseLight && !player.sleeping
        ? 'radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,.62) 92%)'
        : player.role === 'wolf' && player.wolfForm
        ? 'radial-gradient(ellipse at center, rgba(10,30,18,.25) 30%, rgba(2,10,6,.88) 78%)'
        : player.lanternOn
          ? 'radial-gradient(ellipse at center, transparent 9%, rgba(0,0,0,.82) 30%, rgba(0,0,0,.995) 52%)'
          : 'radial-gradient(ellipse at center, rgba(0,0,0,.94) 4%, rgba(0,0,0,1) 30%)';
  } else {
    vig.style.background = 'radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.55) 100%)';
  }
  if (state.cutCam) {
    camera.position.copy(state.cutCam.pos);
    camera.lookAt(state.cutCam.look);
    player.mesh.visible = true;
  } else {
    camera.position.copy(eye);
    camera.lookAt(eye.clone().add(fwd));
  }
  sound.updateListener(player.mesh.position, camYaw);
  // 一人称の手元明かり（自分の体は描かないので光源を目元に置く）
  eyeLight.position.copy(eye).addScaledVector(fwd, 0.6);
  eyeLight.intensity = (state.phase === 'night' || state.phase === 'practice') && player.lanternOn && !player.sleeping ? 7 : 0;
  if (!state.prologueVideo) renderer.render(scene, camera);
}
animate();
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
