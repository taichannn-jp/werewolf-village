import * as THREE from 'three';
import { generateDiscussion, fallbackDiscussion } from './ai.js';

// ---------- 住民 ----------
const CAST = [
  { name: 'ゲンゾウ', age: 68, job: '元猟師', personality: '頑固で口が悪いが村を思う', speech: '荒い爺言葉', pronoun: 'わし', color: 0x8a6d4b },
  { name: 'ミサキ', age: 24, job: '診療所の看護師', personality: '冷静で観察眼が鋭い', speech: '丁寧で落ち着いた口調', pronoun: '私', color: 0xd97a9a },
  { name: 'タクミ', age: 31, job: '大工', personality: '明るく冗談が多いが肝心な所で真面目', speech: 'くだけた男言葉', pronoun: '俺', color: 0x4b7a8a },
  { name: 'ユキエ', age: 52, job: '宿屋の女将', personality: '噂好きで世話焼き', speech: '関西弁混じり', pronoun: 'うち', color: 0xb05a7a },
  { name: 'ソウタ', age: 19, job: '郵便配達', personality: '素直で少し臆病', speech: '若者言葉で敬語混じり', pronoun: '僕', color: 0x5a9a6d },
  { name: 'カエデ', age: 27, job: '教師', personality: '論理的で議論を整理する', speech: 'はきはきした口調', pronoun: '私', color: 0xc46a3a },
  { name: 'ジン', age: 40, job: '酒場の主人', personality: '無口で皮肉屋', speech: '短いぶっきらぼうな口調', pronoun: '俺', color: 0x555f7a },
  { name: 'ハナ', age: 16, job: '神社の巫女見習い', personality: '感受性が強く直感で話す', speech: '柔らかい少女の口調', pronoun: 'わたし', color: 0xe0c060 },
];
const ROLE_JP = { wolf: '人狼', seer: '占い師', guard: '護衛', hunter: '狩人', villager: '村人' };
const ROLE_DESC = {
  wolf: '夜、村人を襲う。相方と生き残れ。',
  seer: '夜、誰かの家へ行ってEキーで占う。人狼かどうか分かる。',
  guard: '夜、守る相手の家前で見張る（家に近づいてEキー）。',
  hunter: '銃を持つ（弾2発）。夜、Fキーで正面の相手を撃てる。',
  villager: '議論と投票で人狼を見つけ、夜は逃げ切れ。',
};

function shuffled(a) { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }
const roles = shuffled(['wolf', 'wolf', 'seer', 'guard', 'hunter', 'villager', 'villager', 'villager', 'villager']);
const people = [
  { name: 'あなた', age: 26, job: '旅人', personality: '', speech: '', pronoun: '私', color: 0x3a6ad9, isPlayer: true },
  ...CAST,
].map((p, i) => ({ ...p, role: roles[i], alive: true, knowledge: [], suspicion: 'まだ定まっていない', mesh: null, home: null, targetPos: null, speed: 2.2 }));
const player = people[0];

const state = {
  day: 1, phase: 'intro', history: [], playerSaid: '', votes: {},
  nightTimer: 0, wolfTarget: null, guardTarget: null, seerDone: false,
  ammo: 2, over: false, discussionBusy: false,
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

scene.add(new THREE.HemisphereLight(0x8aa3cc, 0x1c2418, 0.85));
const moon = new THREE.DirectionalLight(0xcdd9ff, 1.1);
moon.position.set(-30, 45, -20);
moon.castShadow = true;
moon.shadow.camera.left = -55; moon.shadow.camera.right = 55;
moon.shadow.camera.top = 55; moon.shadow.camera.bottom = -55;
scene.add(moon);
const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(3, 24, 24), new THREE.MeshBasicMaterial({ color: 0xf2ead0 }));
moonMesh.position.set(-70, 55, -90); scene.add(moonMesh);

// 地面
const ground = new THREE.Mesh(new THREE.CircleGeometry(70, 48), new THREE.MeshStandardMaterial({ color: 0x2c3a2a, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const plaza = new THREE.Mesh(new THREE.CircleGeometry(13, 36), new THREE.MeshStandardMaterial({ color: 0x5a5148, roughness: 1 }));
plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.02; plaza.receiveShadow = true; scene.add(plaza);

function box(w, h, d, color, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
function roof(w, h, d, color, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h, 4), new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
  m.position.set(x, y, z); m.rotation.y = ry + Math.PI / 4; m.castShadow = true; scene.add(m); return m;
}
function lamp(x, z) {
  box(0.14, 3.4, 0.14, 0x2a2a30, x, 1.7, z);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffd97a }));
  bulb.position.set(x, 3.55, z); scene.add(bulb);
  const l = new THREE.PointLight(0xffc46b, 14, 17, 1.8); l.position.set(x, 3.6, z); scene.add(l);
}

// 公民館（中央）
const hallPos = new THREE.Vector3(0, 0, -16);
box(14, 5.5, 9, 0x7a6248, hallPos.x, 2.75, hallPos.z);
roof(15, 3.6, 10, 0x4a3230, hallPos.x, 7.3, hallPos.z);
box(2.2, 3.4, 0.3, 0x3a2a1c, hallPos.x, 1.7, hallPos.z + 4.6);
for (const dx of [-4.5, 4.5]) {
  const win = box(2.4, 1.8, 0.15, 0xffd97a, hallPos.x + dx, 3.1, hallPos.z + 4.55);
  win.material = new THREE.MeshBasicMaterial({ color: 0xffca6b });
}
lamp(-8, -9); lamp(8, -9); lamp(-8, 6); lamp(8, 6); lamp(-11, 11); lamp(11, 11);

// 家々（住民ごと）
const houseColors = [0x8a7057, 0x77624e, 0x93765c, 0x6d5a48, 0x857055, 0x7d6852, 0x8f7460, 0x715f4c, 0x7a6650];
people.forEach((p, i) => {
  const ang = (i / people.length) * Math.PI * 2 + 0.35;
  const r = 30 + (i % 2) * 5;
  const x = Math.sin(ang) * r, z = Math.cos(ang) * r;
  p.home = new THREE.Vector3(x, 0, z);
  const ry = Math.atan2(-x, -z);
  box(5.4, 3.6, 4.6, houseColors[i], x, 1.8, z, ry);
  roof(6.2, 2.6, 5.4, 0x3e2f2c, x, 4.9, z, ry);
  const door = box(1.1, 2.2, 0.18, 0x33241a, x - Math.sin(ang) * 2.45, 1.1, z - Math.cos(ang) * 2.45, ry);
  door.castShadow = false;
  const win = box(1.1, 1.0, 0.12, 0xffd97a, x - Math.sin(ang) * 2.4 + Math.cos(ang) * 1.5, 2.1, z - Math.cos(ang) * 2.4 - Math.sin(ang) * 1.5, ry);
  win.material = new THREE.MeshBasicMaterial({ color: 0xffca6b });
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

// ---------- キャラクター ----------
function nameSprite(text, color = '#fff') {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
  ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillStyle = color;
  ctx.fillText(text, 128, 42);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false }));
  sp.scale.set(2.6, 0.65, 1); return sp;
}
function makePerson(p) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.85, 6, 12), new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.8 }));
  body.position.y = 1.05; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 18), new THREE.MeshStandardMaterial({ color: 0xf0c8a0, roughness: 0.7 }));
  head.position.y = 2.05; head.castShadow = true; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: 0x2c2118, roughness: 1 }));
  hair.position.y = 2.1; g.add(hair);
  const label = nameSprite(p.name, p.isPlayer ? '#9ec2ff' : '#ffffff');
  label.position.y = 2.85; g.add(label);
  // 人狼変身用（夜に人狼だけ表示が変わる）
  const ears = new THREE.Group();
  for (const dx of [-0.22, 0.22]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 6), new THREE.MeshStandardMaterial({ color: 0x3a3a44 }));
    ear.position.set(dx, 2.5, 0); ears.add(ear);
  }
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x4a4a55 }));
  snout.rotation.x = Math.PI / 2; snout.position.set(0, 1.95, 0.42); ears.add(snout);
  ears.visible = false; g.add(ears);
  g.userData = { body, head, ears, label };
  scene.add(g);
  p.mesh = g;
  return g;
}
people.forEach(makePerson);
player.mesh.position.set(0, 0, 8);
people.slice(1).forEach((p, i) => {
  const ang = (i / 8) * Math.PI * 2;
  p.mesh.position.set(Math.sin(ang) * 6.5, 0, -6 + Math.cos(ang) * 3.5);
});

// ---------- UI ----------
const $ = (id) => document.getElementById(id);
function setPhase(t) { $('phase').textContent = t; }
function say(speaker, line) { $('speaker').textContent = speaker; $('line').textContent = line; }
function log(who, text) {
  const d = document.createElement('div');
  d.innerHTML = `<span class="who"></span> `;
  d.querySelector('.who').textContent = who;
  d.appendChild(document.createTextNode(text));
  $('log').appendChild(d); $('log').scrollTop = $('log').scrollHeight;
}
function hud() {
  const alive = people.filter((p) => p.alive).length;
  $('hud').innerHTML = `<b>${state.day}日目</b>　生存 ${alive}人<br>あなたの役職: <b>${ROLE_JP[player.role]}</b><br><span style="font-size:12px">${ROLE_DESC[player.role]}${player.role === 'hunter' ? `（弾 ${state.ammo}）` : ''}</span>`;
}
function controls(html) { $('controls').innerHTML = html; }
function button(label, fn, disabled = false) {
  const b = document.createElement('button'); b.textContent = label; b.disabled = disabled;
  b.onclick = fn; $('controls').appendChild(b); return b;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- 移動 ----------
const keys = {};
addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; if (e.key.toLowerCase() === 'e') onAction(); if (e.key.toLowerCase() === 'f') onShoot(); });
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
let camYaw = 0, camPitch = 0.42, dragging = false, lastX = 0, lastY = 0;
renderer.domElement.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  camYaw -= (e.clientX - lastX) * 0.005;
  camPitch = Math.max(0.08, Math.min(1.15, camPitch + (e.clientY - lastY) * 0.004));
  lastX = e.clientX; lastY = e.clientY;
});
let stamina = 1;
function movePlayer(dt) {
  if (!player.alive || state.over) return;
  const f = (keys['w'] ? 1 : 0) - (keys['s'] ? 1 : 0);
  const r = (keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0);
  const dash = keys['shift'] && stamina > 0.02 && (f || r);
  stamina = Math.max(0, Math.min(1, stamina + (dash ? -dt * 0.32 : dt * 0.2)));
  $('stamina').style.width = `${stamina * 100}%`;
  if (!f && !r) return;
  const speed = dash ? 8.6 : 4.6;
  const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
  const vx = (-sin * f + cos * r), vz = (-cos * f - sin * r);
  const len = Math.hypot(vx, vz) || 1;
  player.mesh.position.x += (vx / len) * speed * dt;
  player.mesh.position.z += (vz / len) * speed * dt;
  const d = Math.hypot(player.mesh.position.x, player.mesh.position.z);
  if (d > 58) { player.mesh.position.x *= 58 / d; player.mesh.position.z *= 58 / d; }
  player.mesh.rotation.y = Math.atan2(vx, vz);
}
function moveNpc(p, dt, speedMul = 1) {
  if (!p.alive || !p.targetPos) return;
  const to = p.targetPos.clone().sub(p.mesh.position); to.y = 0;
  const dist = to.length();
  if (dist < 0.4) { p.targetPos = null; return; }
  to.normalize();
  p.mesh.position.addScaledVector(to, p.speed * speedMul * dt);
  p.mesh.rotation.y = Math.atan2(to.x, to.z);
}
function gatherAtHall() {
  people.filter((p) => p.alive && !p.isPlayer).forEach((p, i) => {
    const ang = (i / 8) * Math.PI * 2;
    p.targetPos = new THREE.Vector3(Math.sin(ang) * 6.5, 0, -6 + Math.cos(ang) * 3.5);
  });
}
function goHome() {
  people.filter((p) => p.alive && !p.isPlayer).forEach((p) => {
    p.targetPos = p.home.clone().add(new THREE.Vector3(0, 0, 0));
    p.targetPos.x *= 0.86; p.targetPos.z *= 0.86;
  });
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
  state.over = true; state.phase = 'end';
  setPhase(winner === 'village' ? '村の勝利' : '人狼の勝利');
  const reveal = people.map((p) => `${p.name}=${ROLE_JP[p.role]}${p.alive ? '' : '（死亡）'}`).join(' / ');
  say('――', winner === 'village' ? '人狼はすべて倒れた。村に朝が戻った。' : '人狼の数が村人を上回った。村は闇に沈んだ。');
  log('役職公開', reveal);
  controls('');
  button('もう一度遊ぶ', () => location.reload());
}
function kill(p, cause) {
  p.alive = false;
  p.mesh.rotation.x = Math.PI / 2; p.mesh.position.y = 0.45;
  p.mesh.userData.label.visible = false;
  state.history.push(`${state.day}日目: ${p.name}が${cause}。`);
  log('訃報', `${p.name}が${cause}。`);
}

async function discussionRound() {
  state.phase = 'discussion'; setPhase(`${state.day}日目・昼の議論`);
  gatherAtHall(); hud();
  say('公民館', '住民が集まってきた。議論を始める。');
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
    let statements;
    try {
      statements = await generateDiscussion({ ...state, people, playerName: 'あなた' });
    } catch (e) {
      statements = fallbackDiscussion({ ...state, people });
      log('システム', '通信に失敗したため、住民の反応は簡易版になった。');
    }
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

function startNight() {
  state.phase = 'night'; state.nightTimer = 75; state.seerDone = false;
  setPhase(`${state.day}日目・夜`);
  scene.fog.density = 0.026; moon.intensity = 0.75;
  goHome();
  // 人狼AIの標的決定（占い師・狩人を優先気味、相方は襲わない）
  const wolves = people.filter((p) => p.alive && p.role === 'wolf' && !p.isPlayer);
  const prey = people.filter((p) => p.alive && p.role !== 'wolf');
  state.wolfTarget = prey[Math.floor(Math.random() * prey.length)] || null;
  wolves.forEach((w) => { w.mesh.userData.ears.visible = true; w.speed = 6.4; });
  if (player.role === 'wolf') player.mesh.userData.ears.visible = true;
  // 護衛AI
  const guard = people.find((p) => p.alive && p.role === 'guard' && !p.isPlayer);
  state.guardTarget = null;
  if (guard) {
    const cand = people.filter((p) => p.alive && p !== guard);
    state.guardTarget = cand[Math.floor(Math.random() * cand.length)];
    guard.targetPos = state.guardTarget.home.clone().multiplyScalar(0.84);
  }
  // 占いAI
  const seer = people.find((p) => p.alive && p.role === 'seer' && !p.isPlayer);
  if (seer) {
    const cand = people.filter((p) => p.alive && p !== seer && !seer.knowledge.some((k) => k.startsWith(p.name)));
    const t = cand[Math.floor(Math.random() * cand.length)];
    if (t) {
      seer.targetPos = t.home.clone().multiplyScalar(0.84);
      seer.knowledge.push(`${t.name}は${t.role === 'wolf' ? '人狼' : '人狼ではない'}`);
    }
  }
  const guide = {
    wolf: '夜だ。村人を追って捕まえろ（近づけば襲える）。護衛と銃に気をつけろ。',
    seer: '夜だ。占いたい相手の家まで行き、Eキーで占え。',
    guard: '夜だ。守る相手の家前へ行き、Eキーで見張りを始めろ。',
    hunter: '夜だ。人狼が来たらFキーで撃て。弾は2発。',
    villager: '夜だ。人狼が来たら走って逃げろ。家や物陰に隠れろ。',
  }[player.role];
  say('夜', guide + '（夜明けまで約75秒。「朝にする」で早送りもできる）');
  controls('');
  button('朝にする', () => { state.nightTimer = Math.min(state.nightTimer, 0.1); });
  hud();
}

function onAction() {
  if (state.phase !== 'night' || !player.alive) return;
  const near = people.filter((p) => p.alive && !p.isPlayer)
    .map((p) => ({ p, d: player.mesh.position.distanceTo(p.home) }))
    .sort((a, b) => a.d - b.d)[0];
  if (!near || near.d > 6) { say('夜', '近くに家がない。'); return; }
  if (player.role === 'seer' && !state.seerDone) {
    state.seerDone = true;
    const result = near.p.role === 'wolf' ? '人狼だ' : '人狼ではない';
    player.knowledge.push(`${near.p.name}は${result}`);
    say('占い', `${near.p.name}は${result}。`);
    log('占い結果（あなただけ）', `${near.p.name}は${result}。`);
  } else if (player.role === 'guard') {
    state.guardTarget = near.p;
    say('護衛', `${near.p.name}の家前で見張る。`);
  } else {
    say('夜', `${near.p.name}の家だ。中は静かだ。`);
  }
}
function onShoot() {
  if (state.phase !== 'night' || player.role !== 'hunter' || state.ammo <= 0 || !player.alive) return;
  state.ammo--; hud();
  const fwd = new THREE.Vector3(Math.sin(player.mesh.rotation.y), 0, Math.cos(player.mesh.rotation.y));
  const hit = people.filter((p) => p.alive && !p.isPlayer).find((p) => {
    const to = p.mesh.position.clone().sub(player.mesh.position); const d = to.length();
    return d < 16 && to.normalize().dot(fwd) > 0.86;
  });
  if (hit) {
    say('銃声', `${hit.name}に命中した！`);
    kill(hit, '撃たれて倒れた');
    const w = checkWin(); if (w) endGame(w);
  } else {
    say('銃声', '外れた。弾を無駄にした。');
  }
}

function nightUpdate(dt) {
  state.nightTimer -= dt;
  const wolves = people.filter((p) => p.alive && p.role === 'wolf' && !p.isPlayer);
  // 人狼AIが標的を追跡
  if (state.wolfTarget && state.wolfTarget.alive && wolves.length) {
    const t = state.wolfTarget;
    wolves.forEach((w) => { w.targetPos = t.mesh.position.clone(); });
    const closest = Math.min(...wolves.map((w) => w.mesh.position.distanceTo(t.mesh.position)));
    if (closest < 1.5) {
      if (state.guardTarget === t) {
        say('夜', '護衛が襲撃を防いだ！ 人狼は闇に消えた。');
        log('夜の出来事', '何者かが襲われたが、護衛に阻まれたらしい。');
        state.history.push(`${state.day}日目の夜: 襲撃があったが護衛に防がれた。`);
        state.wolfTarget = null;
        wolves.forEach((w) => { w.targetPos = w.home.clone().multiplyScalar(0.86); });
      } else if (t.isPlayer) {
        say('襲撃', '人狼に捕まった……。');
        kill(player, '人狼に襲われた');
        hud();
        const w = checkWin();
        if (w) { endGame(w); return; }
        state.wolfTarget = null;
      } else {
        kill(t, '人狼に襲われた');
        state.wolfTarget = null;
        wolves.forEach((w) => { w.targetPos = w.home.clone().multiplyScalar(0.86); });
      }
    }
  }
  // プレイヤーが人狼: 近づいた村人を襲える
  if (player.role === 'wolf' && player.alive) {
    const victim = people.find((p) => p.alive && !p.isPlayer && p.role !== 'wolf'
      && p.mesh.position.distanceTo(player.mesh.position) < 1.6);
    if (victim && !state.playerKilledTonight) {
      if (state.guardTarget === victim) {
        say('襲撃', '護衛に阻まれた！ 逃げろ。');
        state.playerKilledTonight = true;
      } else {
        state.playerKilledTonight = true;
        kill(victim, '人狼に襲われた');
        say('襲撃', `${victim.name}を襲った。朝までに家へ戻れ。`);
      }
    }
  }
  if (state.nightTimer <= 0) dawn();
}
function dawn() {
  state.day++; state.playerKilledTonight = false;
  scene.fog.density = 0.016; moon.intensity = 1.1;
  people.forEach((p) => { p.mesh.userData.ears.visible = false; if (p.role === 'wolf') p.speed = 2.2; });
  const w = checkWin();
  if (w) { endGame(w); return; }
  if (!player.alive) {
    setPhase('あなたは死んだ');
    say('――', 'あなたは死んだ。村の行く末を見守ることしかできない。');
    controls(''); button('もう一度遊ぶ', () => location.reload());
    state.phase = 'dead';
    return;
  }
  discussionRound();
}

// ---------- 導入 ----------
function intro() {
  hud();
  say('霧の村', `あなたは旅人。村に人狼が紛れ込んでいる。あなたの役職は「${ROLE_JP[player.role]}」。${ROLE_DESC[player.role]}`);
  log('村の掟', '昼は公民館で議論し投票で処刑する。夜は役職の行動を自分の足で行う。');
  controls('');
  button('公民館へ集まる（議論を始める）', discussionRound);
  button('村を歩いてみる', () => { say('村', 'WASDで歩ける。準備ができたら議論を始めよう。'); controls(''); button('議論を始める', discussionRound); });
}
intro();

// QA用フック
window.__WEREWOLF__ = { people, player, state, discussionRound, startNight, dawn };

// ---------- ループ ----------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  movePlayer(dt);
  people.filter((p) => !p.isPlayer).forEach((p) => moveNpc(p, dt));
  if (state.phase === 'night' && !state.over) nightUpdate(dt);
  const target = player.mesh.position;
  const dist = 11;
  camera.position.set(
    target.x + Math.sin(camYaw) * Math.cos(camPitch) * dist,
    target.y + Math.sin(camPitch) * dist + 1.6,
    target.z + Math.cos(camYaw) * Math.cos(camPitch) * dist,
  );
  camera.lookAt(target.x, target.y + 1.7, target.z);
  renderer.render(scene, camera);
}
animate();
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
