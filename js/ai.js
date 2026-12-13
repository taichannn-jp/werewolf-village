import * as config from './config.js';

// 複数キー対応: configに GEMINI_API_KEYS（リスト）があればそれを使い、無ければ従来の GEMINI_API_KEY 1本。
// 失敗したら次のキーへ自動で切り替える（ローテーション）。キー値はconfig埋め込みのみで、ログ・報告に出さない。
const API_KEYS = (Array.isArray(config.GEMINI_API_KEYS) && config.GEMINI_API_KEYS.length
  ? config.GEMINI_API_KEYS
  : [config.GEMINI_API_KEY]).filter(Boolean);
const GEMINI_MODEL = config.GEMINI_MODEL;
let keyIndex = 0;

const MODELS = [GEMINI_MODEL, 'gemini-2.5-flash-lite', 'gemini-2.5-flash'].filter(Boolean);

async function callGemini(systemPrompt, userPrompt, maxTokens = 1400) {
  if (!API_KEYS.length) throw new Error('NO_KEY');
  let lastErr = null;
  for (let ki = 0; ki < API_KEYS.length; ki++) {
    const key = API_KEYS[(keyIndex + ki) % API_KEYS.length];
    for (const model of [...new Set(MODELS)].slice(0, 2)) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
              generationConfig: {
                temperature: 0.85,
                maxOutputTokens: maxTokens,
                responseMimeType: 'application/json',
                thinkingConfig: { thinkingBudget: 0 },
              },
            }),
          },
        );
        if (!res.ok) throw new Error('HTTP_' + res.status);
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.map((x) => x.text || '').join('') || '';
        const m = text.match(/\{[\s\S]*\}/);
        if (!m) throw new Error('NO_JSON');
        keyIndex = (keyIndex + ki) % API_KEYS.length;
        return JSON.parse(m[0]);
      } catch (e) {
        lastErr = e;
      }
    }
  }
  throw lastErr || new Error('AI_FAILED');
}

const ROLE_JP = { wolf: '人狼', seer: '占い師', guard: '護衛', hunter: '狩人', villager: '村人'};

// 全AI住民共通の前提ルール（人狼ゲームの常識。記憶でなく調査に基づく。出典はSPEC.md）
export const COMMON_RULES = [
'人狼ゲームの前提ルール（全員が知っている常識）:',
'配役は9人: 人狼2・占い師1・護衛1・狩人1・村人4。この村に霊能者と狂人はいない。',
'占い師の占い結果は確実に真実である（「人狼だ」と出れば本当に人狼、「人狼ではない」と出れば本当に人狼ではない）。占い結果そのものを疑う発言はしない。疑うべきは「占い師を名乗る者が本物かどうか」である。',
'霊能結果も確実である（一般原則）。狂人は占いで「人狼ではない」と出る（一般原則）。',
'人狼は村人のふりをして嘘をつく。人狼同士は互いを知っている。占い師を騙って名乗り出る（対抗CO）こともある。',
'護衛が守った相手への襲撃は防げる。狩人は銃で撃てる。',
'処刑された人の役職は明かされない。夜に襲われて死んだ人は人狼ではない。',
'勝利条件: 村側は人狼を全員処刑・射殺すること。人狼側は人狼の数が村側と同数以上になること。',
'1日目は処刑投票なし。夜に襲撃と役職行動があり、翌朝に犠牲者が発表されてから議論・投票する。',
'夜は各自が実際に村を歩く。明かりの範囲しか見えず、目撃情報は見た本人だけが知る。緊急の鐘が鳴ると全員が中央に集合して緊急議論になる。',
].join('\n');

// 定石（調査出典はSPEC.md: 人狼ジャッジメント攻略／人狼盤面ボード／MAFIA用語集）
export const STRATEGY = [
'定石:',
'占い師: 結果を持ったら早めに名乗り出て「○○白／○○黒」を明確に出すのが定石。遅れると信用が落ちる。占い先はグレー（未占い）の中から怪しい人・発言力のある人を選ぶ。',
'占い騙り（人狼）: 対抗COは有力な選択肢。騙るなら真っぽい占い理由を用意し、仲間の人狼に白を出して守る（囲い）、吊られそうな人に便乗して黒を出すのは偽の特徴なので避ける。真占いを早めに襲って偽の情報を通す手もある。',
'真偽の見分け: 結果の矛盾、白先の偏り（囲い）、黒を出すタイミング（便乗黒）、グレー潰しの効率、噛まれ方（人狼が噛みたくない占い師は真の可能性が高い）、死亡状況との矛盾（黒出しした相手が夜に噛まれたら偽確定）を見る。1つの材料で決めつけず複数を積み上げる。',
'村人: グレー詰め（未確定の人を順に狭める）とライン考察（投票・発言・庇い合いの関係性から陣営を読む）で疑いを絞る。投票先の変遷と一貫性を見る。',
'護衛: 占い師を最優先に守るのが基本。護衛成功（GJ）が出たら同じ先を守り続けるのが安定。名乗り出ると狙われるのでタイミングを見極める。',
'人狼の襲撃先: 真占い・確白・議論をリードする人を狙うのが定石。ただし護衛の読み（占い師護衛）を外す必要がある。偽占いに白を出された相手をあえて噛む漂白噛みで偽占いの信用を上げる手もある。',
'最終日: 残り人数と人狼数を数え、誰を吊れば勝てるかを盤面で整理してから投票する。',
].join('\n');

// 記憶ストリームの想起: 新しさ・重要度・関連度（経緯や相手の名前への言及）で上位を引く
function memoryLines(state, p) {
  const mem = p.memory || [];
  if (!mem.length) return '';
  const context = (state.history || []).slice(-8).join(' ');
  const scored = mem.map((m, i) => {
    const recency = (i + 1) / mem.length;
    const importance = (m.importance || 5) / 10;
    let relevance = 0;
    for (const q of state.people) if (q !== p && m.text.includes(q.name) && context.includes(q.name)) relevance += 0.5;
    return { m, score: recency * 0.8 + importance * 1.2 + Math.min(1, relevance) };
  }).sort((a, b) => b.score - a.score).slice(0, 3);
  return ` 記憶: ${scored.map(({ m }) => m.text).join(' / ')}`;
}

function castLines(state, aiPeople) {
return aiPeople
.map((p) => {
const secret =
p.role === 'wolf'
? `相方の人狼は${state.people.find((q) => q.role === 'wolf' && q!== p)?.name}。正体を隠し、村人のふりをして疑いを逸らす。嘘をついてよい。占い騙り（対抗CO）も選択肢。`
: p.role === 'seer'
? p.knowledge.length
? `占い結果（確実に真実）: ${p.knowledge.join(' / ')}。公表するか伏せるかは自分で判断。公表するなら白／黒を明確に。`
: 'まだ占い結果はない。'
: p.role === 'guard'
? '護衛。占い師を最優先に守る読みをする。名乗り出るかは慎重に判断。'
: p.role === 'hunter'
? '狩人。銃を持つ。名乗り出ると狙われる。'
: '特別な情報はない。グレー詰めとライン考察で疑いを絞る。';
const wit = p.witnesses && p.witnesses.length
? ` 夜の目撃（本人のみ知る。公表するかは自分で判断。人狼なら嘘に混ぜてもよい）: ${p.witnesses.slice(-3).join(' / ')}`
: '';
const tired = p.energy!= null && p.energy < 45? ' 昨夜あまり寝ておらず疲れている（発言に眠気・苛立ちが混ざる）': '';
const plan = p.plan ? ` 今夜の計画: ${p.plan}` : '';
const reflection = p.reflection ? ` 現在の見立て: ${p.reflection}` : '';
return `- ${p.name}（${p.age}歳・${p.job}）性格:${p.personality} 口調:${p.speech} 一人称:${p.pronoun} 役職:${ROLE_JP[p.role]} ${secret}${wit}${tired} 現在の疑い:${p.suspicion}${reflection}${plan}${memoryLines(state, p)}`;
})
.join('\n');
}

const SYSTEM_BASE =
'あなたは人狼ゲームの住民たちを演じる。各自の性格・口調・一人称を守り、人間らしい短い発言（1〜3文）をする。' +
'推理は具体的に「誰をなぜ疑うか」を含める。全員が同じ結論に寄らないこと。迷い・反論・感情の揺れを入れる。' +
'ゲームのメタ発言（AI、プロンプト等）は禁止。\n' + COMMON_RULES + '\n' + STRATEGY;

// 議論の初回ラウンド: 全AIが1回ずつ発言＋投票先（1回呼び出し）
export async function generateDiscussion(state) {
const alive = state.people.filter((p) => p.alive);
const aiPeople = alive.filter((p) =>!p.isPlayer);
const roster = alive.map((p) => p.name).join('、');
const user = `霧の村の人狼ゲーム。${state.day}日目の昼、公民館で議論している。
生存者: ${roster}
これまでの経緯:
${state.history.slice(-16).join('\n') || '（1日目の夜が明けた。処刑投票はまだ行われていない）'}
${state.playerSaid? `プレイヤー（${state.playerName}）の発言: 「${state.playerSaid}」\nこれへの反応も含めること。`: ''}
登場人物（AI住民）:
${castLines(state, aiPeople)}

各AI住民が順に1回ずつ発言し、最後に投票先を決める。投票は自分の疑いと発言内容に整合させる（人狼は相方に投票しない）。
各住民は自分の記憶と現在の見立てを踏まえて発言し、発言の最後に「今の見立て」を更新する（belief）。
占い師は結果の公表／伏せる判断を定石に沿って行う。人狼は占い騙りをするかどうかも含め、村人のふりをして立ち回る。
JSONのみ返す: {"statements":[{"name":"名前","text":"発言","vote":"投票先の名前","belief":"今の見立てを1文で（誰が怪しいか・盤面の整理）"}]}`;
const out = await callGemini(SYSTEM_BASE, user);
if (!Array.isArray(out.statements) ||!out.statements.length) throw new Error('EMPTY');
return out.statements;
}

// プレイヤー発言への反応: 2〜3人が反応し、投票先も更新しうる（1発言につき1回呼び出し）
export async function generateReplies(state, playerText, contextLabel) {
const alive = state.people.filter((p) => p.alive);
const aiPeople = alive.filter((p) =>!p.isPlayer);
const roster = alive.map((p) => p.name).join('、');
const user = `霧の村の人狼ゲーム。${state.day}日目、${contextLabel}。
生存者: ${roster}
これまでの経緯と会話:
${state.history.slice(-18).join('\n')}
プレイヤー（${state.playerName}）が今こう発言した: 「${playerText}」
登場人物（AI住民）:
${castLines(state, aiPeople)}

プレイヤーの発言に反応するAI住民を2〜3人選び、順に発言させる。全員は発言しない。反応は発言内容に直接答えること（質問には答える、疑われたら反論する、占い結果を聞かれたら公表判断をする等）。
各発言者は現時点の投票先も示す（人狼は相方に投票しない）。
JSONのみ返す: {"statements":[{"name":"名前","text":"発言","vote":"投票先の名前","belief":"今の見立てを1文で（誰が怪しいか・盤面の整理）"}]}`;
const out = await callGemini(SYSTEM_BASE, user, 900);
if (!Array.isArray(out.statements) ||!out.statements.length) throw new Error('EMPTY');
return out.statements.slice(0, 3);
}

// 近接個別会話: 相手1人の返答（1発言につき1回呼び出し）
export async function generatePrivateReply(state, person, playerText) {
const user = `霧の村の人狼ゲーム。${state.day}日目。プレイヤー（旅人）が${person.name}に近づいて話しかけている。周りに他の住民はいない個別会話。
これまでの経緯:
${state.history.slice(-12).join('\n')}
相手:
${castLines(state, [person])}
プレイヤーの発言: 「${playerText}」

${person.name}として1〜3文で返答する。役職の秘密は、名乗り出る判断をした場合を除き明かさない。人狼なら村人のふりをして嘘をついてよい。
JSONのみ返す: {"text":"返答"}`;
const out = await callGemini(SYSTEM_BASE, user, 500);
if (!out.text) throw new Error('EMPTY');
return out.text;
}

// 夜の行動判断: 全AI分を1回で決める（夜開始時＋約12秒ごとのティック＋異変時）
// 判断は実AIが行い、コードは物理・移動・判定の実行だけを担う。
export async function decideNightActions(state, situation = '') {
  const aiPeople = state.people.filter((p) => p.alive && !p.isPlayer);
  const roster = state.people.filter((p) => p.alive).map((p) => p.name).join('、');
  // 知覚の構造化（ZETA式）: 各住民が実際に知覚できる範囲だけを渡す。見えない相手の位置は渡さない
  const sightOf = (p) => (p.role === 'wolf' && p.wolfForm ? 30 : p.lanternOn ? 8 : 2.5);
  const dist = (a, b) => Math.round(a.distanceTo(b));
  const status = aiPeople.map((p) => {
    const area = p.hidden ? '家に籠っている' : p.sleeping ? '寝ている' : '外にいる';
    const alert = p.alert > 0 ? '警戒中（足音・気配に気づいた）' : '平常';
    const form = p.role === 'wolf' ? (p.wolfForm ? '狼の姿' : '人間の姿') : '';
    const seen = state.people
      .filter((q) => q !== p && q.alive && !q.hidden && q.mesh && p.mesh
        && q.mesh.position.distanceTo(p.mesh.position) <= sightOf(p))
      .map((q) => `${q.isPlayer ? '旅人' : q.name}（${dist(p.mesh.position, q.mesh.position)}m${q.role === 'wolf' && q.wolfForm ? '・狼の姿' : ''}）`)
      .join('、') || 'なし';
    const places = p.mesh && p.home
      ? `自宅まで${dist(p.mesh.position, p.home)}m / 中央の鐘まで${Math.round(Math.hypot(p.mesh.position.x, p.mesh.position.z - 1))}m`
      : '';
    const cd = p.role === 'wolf' && p.attackCd > 0 ? ` / 襲撃クールダウン残り${Math.ceil(p.attackCd)}秒` : '';
    return `- ${p.name}: ${area} / ${alert} / 体力${Math.round(p.energy)} / 明かり${p.lanternOn ? '点灯' : '消灯'} ${form} 現在の行動:${p.nightAction || '未定'} / 見えている相手: ${seen} / ${places}${cd}`;
  }).join('\n');
  const user = `霧の村の人狼ゲーム。${state.day}日目の夜。各自が実際に村を歩いて行動している。今この瞬間の判断を決める。
生存者: ${roster}
${situation ? '状況: ' + situation + '\n' : ''}これまでの経緯:
${state.history.slice(-12).join('\n')}
登場人物（AI住民）:
${castLines(state, aiPeople)}
各人の現在の状態:
${status}

各AI住民の次の行動を、性格・役職・状況から判断して選ぶ。判断はあなた（実AI）が行う。
action（行動）:
- home: 自分の家に帰って籠って寝る（体力回復、安全）
- patrol: 村を見回る（目撃の可能性、疲労、襲われる危険）
- visit: 他の住民の家を訪ねる（targetに相手の名前）
- guard: 守る相手の家前で見張る（護衛のみ。targetに相手の名前）
- seer-home: 自宅に籠って占い道具で占う（占い師のみ。targetに占う相手の名前）
- hunt: 襲撃に出る（人狼のみ。targetに襲う相手の名前。真占い・確白・議論をリードする人を狙う定石と、護衛の読み、目撃リスクを踏まえる）
- bell: 中央の緊急の鐘へ走って鳴らす（襲撃に気づいた村人等）
- flee-home: 家へ逃げ帰る
- wait: その場で様子を見る
各人は自分の記憶・現在の見立て・今夜の計画を踏まえ、計画を続けるか変えるかも判断する。見えている相手と距離、警戒、クールダウン、自宅と鐘までの距離を踏まえること。見えていない相手の居場所は分からない前提で判断すること。
あわせて各人について決める:
- light: on（明かり点灯）/ off（消灯して紛れる）
- pace: sneak（忍び足、遅いが足音なし）/ normal / dash（走る、速いが足音でバレる）
- form: 人狼のみ human（人間の姿、明かりを持って紛れる）/ wolf（狼の姿、襲撃と夜視）。人狼以外は null
- plan: 今夜の意図を1文で（例: 占い師を守りながら中央付近で様子を見る）。次の判断で継続／変更を判断する材料になる
JSONのみ返す: {"actions":[{"name":"名前","action":"行動","target":"相手の名前またはnull","light":"onまたはoff","pace":"sneak/normal/dash","form":"human/wolf/null","plan":"今夜の意図","reason":"短い理由"}]}`;
  const out = await callGemini(SYSTEM_BASE, user, 1200);
  if (!Array.isArray(out.actions) || !out.actions.length) throw new Error('EMPTY');
  return out.actions;
}
