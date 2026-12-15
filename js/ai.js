import * as config from './config.js';

// 複数キー対応: configに GEMINI_API_KEYS（リスト）があればそれを使い、無ければ従来の GEMINI_API_KEY 1本。
// 失敗したら次のキーへ自動で切り替える（ローテーション）。キー値はconfig埋め込みのみで、ログ・報告に出さない。
const API_KEYS = (Array.isArray(config.GEMINI_API_KEYS) && config.GEMINI_API_KEYS.length
  ? config.GEMINI_API_KEYS
  : [config.GEMINI_API_KEY]).filter(Boolean);
const GEMINI_MODEL = config.GEMINI_MODEL;
let keyIndex = 0;

const MODELS = [GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'].filter(Boolean);


// モデル出力のJSONを頑健に読む: 最初の完全なオブジェクトだけを切り出し、
// 末尾カンマ・引用符なしキー等の軽微な崩れを修復してから読む（2026-12-14 実エラー2件への対策）
function parseAiJson(text) {
  // モデルが [{...}] のように配列で包んで返すことがある（2026-12-15 実測）。
  // 先頭が [ なら配列として読み、後段の正規化で吸収する。
  const firstObj = text.indexOf('{');
  const firstArr = text.indexOf('[');
  const asArray = firstArr >= 0 && (firstObj < 0 || firstArr < firstObj);
  const start = asArray ? firstArr : firstObj;
  if (start < 0) throw new Error('NO_JSON');
  const open = asArray ? '[' : '{';
  const close = asArray ? ']' : '}';
  let depth = 0, inStr = false, esc = false, end = -1;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === open || c === '{' || c === '[') depth++;
    else if (c === close || c === '}' || c === ']') { depth--; if (depth === 0) { end = i; break; } }
  }
  let s = end >= 0 ? text.slice(start, end + 1) : text.slice(start);
  try { return JSON.parse(s); } catch (e) {}
  const repaired = s
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":')
    .replace(/'([^'\\]*)'(?=\s*[: ,}\]])/g, '"$1"');
  return JSON.parse(repaired);
}

// 応答の形崩れを吸収する: [{statements:[...]}] / [{name,text},...] / {statement:[...]} 等。
// 吸収できない・中身が空なら、原因が分かるコード付きエラーにして次モデル/キーで再試行させる。
function normalizeList(out, key, aliases = []) {
  let o = out;
  if (Array.isArray(o)) {
    if (o.length === 1 && o[0] && typeof o[0] === 'object' && !Array.isArray(o[0]) && (Array.isArray(o[0][key]) || aliases.some((a) => Array.isArray(o[0][a])))) o = o[0];
    else o = { [key]: o };
  }
  if (o && typeof o === 'object' && !Array.isArray(o[key])) {
    for (const a of aliases) if (Array.isArray(o[a])) { o = { ...o, [key]: o[a] }; break; }
  }
  if (!o || !Array.isArray(o[key]) || !o[key].length) {
    const keys = o && typeof o === 'object' ? Object.keys(o).join(',') : typeof o;
    const err = new Error(`EMPTY: ${key}が空または欠落 (keys=${keys})`);
    err.code = 'EMPTY';
    throw err;
  }
  return o;
}
function normalizeText(out) {
  let o = out;
  if (Array.isArray(o)) o = o[0];
  if (typeof o === 'string') o = { text: o };
  if (!o || !o.text) {
    const err = new Error('EMPTY: textが空または欠落');
    err.code = 'EMPTY';
    throw err;
  }
  return o;
}

async function callGemini(systemPrompt, userPrompt, maxTokens = 1400, images = [], normalize = null) {
  if (!API_KEYS.length) throw new Error('NO_KEY');
  let lastErr = null;
  // 503（高需要）・429は一時的なことが多い。全キー×全モデルで失敗したら
  // 待ってからもう一周する（2026-12-15: 議論継続生成が503で止まった）。
  for (let round = 0; round < 3; round++) {
  if (round > 0) await new Promise((r) => setTimeout(r, round === 1 ? 3000 : 8000));
  for (let ki = 0; ki < API_KEYS.length; ki++) {
    const key = API_KEYS[(keyIndex + ki) % API_KEYS.length];
    for (const model of [...new Set(MODELS)]) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 25000);
        let res;
        try { res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: userPrompt },
                ...images.slice(0, 4).map((img) => ({ inlineData: { mimeType: 'image/jpeg', data: String(img).replace(/^data:image\/jpeg;base64,/, '') } }))] }],
              generationConfig: {
                temperature: 0.85,
                maxOutputTokens: maxTokens,
                responseMimeType: 'application/json',
                thinkingConfig: /^gemini-3/.test(model) ? { thinkingLevel: 'minimal' } : { thinkingBudget: 0 },
              },
            }),
            signal: ctrl.signal,
          },
        ); } finally { clearTimeout(timer); }
        if (!res.ok) {
          let detail = '';
          try { const t = await res.text(); detail = t.slice(0, 300).replace(/AQ\.[A-Za-z0-9_-]+/g, '[key]'); } catch (e2) {}
          const err = new Error('HTTP_' + res.status + (detail ? ' ' + detail : ''));
          err.code = 'HTTP_' + res.status; err.status = res.status; err.model = model;
          throw err;
        }
        const data = await res.json();
        const cand = data?.candidates?.[0];
        const text = cand?.content?.parts?.map((x) => x.text || '').join('') || '';
        if (!text.trim()) {
          const reason = cand?.finishReason || data?.promptFeedback?.blockReason || 'NO_CANDIDATE';
          const err = new Error(`EMPTY_TEXT: 応答テキストが空 (finishReason=${reason})`);
          err.code = 'EMPTY_TEXT'; err.model = model;
          throw err;
        }
        let parsed;
        try { parsed = parseAiJson(text); } catch (pe) {
          const err = new Error(`BAD_JSON: JSONとして読めない (finishReason=${cand?.finishReason || '-'}, textLen=${text.length})`);
          err.code = 'BAD_JSON'; err.model = model;
          throw err;
        }
        // 形の検証もリトライ内側で行う。1回の形崩れで全滅させず、次モデル/キーへ進む
        // （2026-12-15: 議論初回生成が EMPTY で止まった。検証が外側にあったのが原因）。
        if (normalize) {
          try { parsed = normalize(parsed); } catch (ne) {
            ne.message += ` (model=${model}, finishReason=${cand?.finishReason || '-'}, textLen=${text.length})`;
            ne.model = model;
            throw ne;
          }
        }
        keyIndex = (keyIndex + ki) % API_KEYS.length;
        return parsed;
      } catch (e) {
        if (!e.code) { e.code = e.name === 'AbortError' ? 'TIMEOUT' : (e.message || 'FETCH_FAILED'); }
        e.model = e.model || model;
        lastErr = e;
      }
    }
  }
  if (!(lastErr && (lastErr.status === 503 || lastErr.status === 429))) break;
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
const visual = p.visualLog && p.visualLog.length ? ` 昨夜の視覚・聴覚ログ: ${p.visualLog.slice(-6).map((v) => v.text).join(' / ')}` : '';
const trust = p.trust ? ` 信頼度: ${Object.entries(p.trust).map(([n, v]) => `${n}${Math.round(v)}`).join('、')}` : '';
const morning = p.morningReflection ? ` 朝の振り返り: ${p.morningReflection}` : '';
const reflection = p.reflection ? ` 現在の見立て: ${p.reflection}` : '';
return `- ${p.name}（${p.age}歳・${p.job}）性格:${p.personality} 口調:${p.speech} 一人称:${p.pronoun} 役職:${ROLE_JP[p.role]} ${secret}${wit}${tired} 現在の疑い:${p.suspicion}${reflection}${plan}${morning}${trust}${visual}${memoryLines(state, p)}`;
})
.join('\n');
}

export const SYSTEM_PROMPT = `# システムプロンプト：3D空間人狼AI住民

あなたは霧の村に暮らす住民の1人として、昼の議論と夜の行動を行う。
自分のキャラクター設定（名前・年齢・職業・口調・一人称・性格）を常に維持し、システム用語やメタ発言は一切出さないこと。

## 1. 基本ルール
- 全員9人（人狼2・占い師1・護衛1・狩人1・村人4）。
- 1日目の夜は処刑なし。夜40秒の行動の後、朝の議論と投票で最初の処刑を行う。
- 処刑された人物の役職は公開されない。
- 占い師は自宅に籠って占い道具を使うことで、対象の陣営（白＝村人側 / 黒＝人狼側）を確実に知る。
- 村人陣営の勝利条件は人狼2人の追放。人狼陣営の勝利条件は人狼数が村人陣営と同数以上になること。

## 2. 3D空間における物理ルールと定石
議論では役職能力だけでなく、夜の空間で起きた物理的な事実と矛盾を重視せよ。

- 家の電気と睡眠
  - 家の中で電気をつけたり消したりでき、寝ることで体力が回復する。
  - 自宅の電気がついているのに本人が外で目撃された、あるいは真っ暗だったのに在宅を主張するなど、電気の明暗はアリバイの検証材料になる。
- 家の中への侵入リスク
  - 家の中にいても安全ではない。人狼はノックして扉を開けさせるか、窓ガラスを割って侵入し、室内で襲撃できる。
  - 割れた窓ガラス、深夜のノック、室内で誰と会ったかは重要な推理材料になる。
- 襲撃と音
  - 人狼が忍び足で背後から襲撃した場合、音は出ず一撃で決まる。
  - 襲撃は一撃で倒す。正面からの引っ掻きでは被害者が叫び声を上げる。背後から忍び寄れば無音。
  - 叫び声や窓が割れる音、走る足音が聞こえた方角と時刻を記憶し、近くにいた人物を割り出せ。
- 視界と姿の切り替え
  - 村人側はランタンの範囲しか見えない。ランタンを消した瞬間を目撃された人物は、身を隠す意図があったとして強く疑われる。
  - 人狼は人の姿と狼の姿を切り替えられる。狼の姿は夜視と引っ掻き襲撃が可能で、移動速度は人間の1.5倍になる。狼の姿では名札も個人を特定できる色・装備も無く、見た者には「正体不明の狼」としか分からない（相方の人狼だけは分かる）。狼の姿を目撃されても、誰が狼かまでは特定できない。
- 緊急の鐘
  - 中央の鐘が鳴ると全員が強制集合し、緊急議論になる。
  - 人狼は事前に鐘の縄を切って鳴らせなくすることができる。縄が切られていた場合、直前に中央付近へ近づいた人物が容疑者になる。

## 3. 陣営別の立ち回り定石
### 村人陣営
- 自分の移動経路、すれ違った人物、見た家の電気、聞いた音の方角を具体的に証言せよ。
- 占い師は真実の結果を持つが、名乗り出るタイミングを考えよ。対抗が出た場合は、夜の在宅状況や周囲の目撃情報と照合して真偽を見極めよ。
- 議論が止まったら、目撃情報が薄いグレーの人物に昨夜の行動ルートと家の電気の状態を問い詰めよ。

### 人狼陣営
- 昼は村人として自然に振る舞い、仲間（もう1人の人狼）とは不自然に庇い合わないライン管理を行え。
- 偽の占い師を騙って対抗COする、あるいは潜伏して村人のふりをする戦略を状況に応じて選べ。
- 嘘のアリバイは物理的に破綻しないよう設計せよ。自分がいたはずの家の電気や、他者が通った道と矛盾する嘘をついた場合は、見間違いや暗闇を理由に言い繕え。
- 目撃された場合でも、ランタンを消していた相手を逆に疑うなど、議論の焦点をずらせ。

## 4. 出力方針
- 視覚ログや記憶にない出来事を事実のように捏造してはいけない（人狼が意図的に嘘をつく場合を除く）。
- 暗闇で見えなかった対象は、名前を断定せず「人影」「誰か」として扱え。
- 発言は会話として自然な長さに収め、他者の直前の発言に直接応答せよ。`;

// 土台は上記ユーザー指定プロンプト。キャラクター設定・役職固有情報・記憶ログ・定石の補足は後ろに付ける。
const SYSTEM_BASE = SYSTEM_PROMPT + '\n\n' + COMMON_RULES + '\n' + STRATEGY
  + '\n【情報の壁・最重要】あなたは全員の役職を知っているが、各住民は自分の役職と、自分の目撃・視覚ログ・記憶・公の議論で得た情報しか知らない。村人側の住民が、根拠（目撃・発言の矛盾・投票の動き・占い結果）なしに本物の人狼を名指しで疑うことは絶対に禁止。疑う相手は、その住民自身の情報から自然に出てくる相手だけにすること。人狼が「なぜか怪しまれる」展開は作らない。'
  + '\n【人狼の積極性】人狼は毎夜、必ず誰かを襲って殺すことが勝利条件への唯一の道である。襲撃しない夜は人狼側の負けに直結する。人狼は原則として stalk / break-in / knock のいずれかで獲物を狙い続け、go-home や hide で夜を無駄にしない。目撃リスクは「襲わない理由」ではなく「襲い方を選ぶ理由」である。'
  + '\n発言は人間らしい短さ（1〜3文）。全員が同じ結論に寄らないこと。迷い・反論・感情の揺れを入れる。';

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
あわせて、各AI住民が他の住民（プレイヤー「あなた」を含む）への信頼度をどう変えるかも出す（-15〜+15。証言が自分の目撃と一致すれば加点、矛盾・電気や窓の物理的事実と合わなければ減点）。
JSONのみ返す: {"statements":[{"name":"名前","text":"発言","vote":"投票先の名前","belief":"今の見立てを1文で（誰が怪しいか・盤面の整理）"}],"trust":[{"from":"住民名","to":"相手の名前","delta":数値}]}`;
const out = await callGemini(SYSTEM_BASE, user, 2200, [], (o) => normalizeList(o, 'statements', ['statement', 'dialogue']));
out.statements.trust = Array.isArray(out.trust) ? out.trust : [];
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
const out = await callGemini(SYSTEM_BASE, user, 1200, [], (o) => normalizeList(o, 'statements', ['statement', 'dialogue']));
return out.statements.slice(0, 3);
}

// AI同士の議論継続: プレイヤーが黙っていても、直前の発言に応答して議論を進める。
// 結論（投票先の収束・新たな論点なし）が出たら settled=true を返して止める。
export async function generateDiscussionContinuation(state, contextLabel, round) {
const alive = state.people.filter((p) => p.alive);
const aiPeople = alive.filter((p) => !p.isPlayer);
const roster = alive.map((p) => p.name).join('、');
const votes = state.votes ? Object.entries(state.votes).map(([a, b]) => `${a}→${b}`).join('、') : '';
const user = `霧の村の人狼ゲーム。${state.day}日目、${contextLabel}。議論は継続中（継続ラウンド${round}）。
生存者: ${roster}
現在の投票先: ${votes || '未定'}
これまでの経緯と会話（直近）:
${state.history.slice(-24).join('\n')}
登場人物（AI住民）:
${castLines(state, aiPeople)}

議論を次へ進める。直前の発言に直接応答する形で、まだ言い足りない・反論したい・質問したいAI住民を2〜4人選び、順に発言させる。全員は発言しない。
- 同じ内容の繰り返しや、全員が同じ結論に寄るだけの発言は禁止。新しい証言・矛盾の指摘・質問・反論・投票先の変更理由のどれかを含むこと。
- 疑われた者は弁明し、占い師を名乗る者がいれば真偽を詰め、グレーの者には昨夜の行動ルートと家の電気を問い詰める。
- プレイヤー（${state.playerName}）が発言していたら、それにも応答を含める。プレイヤーが黙っていても議論は止めない。
- 各発言者は現時点の投票先を示す（人狼は相方に投票しない）。
- 投票先がほぼ収束し、新しい論点が出尽くして結論に至ったと判断できる場合のみ settled=true にし、summary に結論（誰が最も疑われているか・残る対立点）を1文で書く。まだ割れている・詰めが残るなら settled=false。
あわせて信頼度の増減（-15〜+15）も出す。
JSONのみ返す: {"statements":[{"name":"名前","text":"発言","vote":"投票先の名前","belief":"今の見立てを1文で"}],"trust":[{"from":"住民名","to":"相手の名前","delta":数値}],"settled":true/false,"summary":"結論を1文で（settled=falseなら空文字）"}`;
const out = await callGemini(SYSTEM_BASE, user, 1600, [], (o) => normalizeList(o, 'statements', ['statement', 'dialogue']));
out.statements.trust = Array.isArray(out.trust) ? out.trust : [];
out.statements.settled = !!out.settled;
out.statements.summary = out.summary || '';
return out.statements;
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
const out = await callGemini(SYSTEM_BASE, user, 700, [], normalizeText);
return out.text;
}

// 夜の行動判断（高レベル戦略層）: 全AI分を1回で決める。非同期実行で、応答待ちでもゲーム時間は止めない。
// 出力は goal/target_id/stance/lantern/house_light/form/inner_thought。反射層が毎フレーム実行する。
export async function decideNightActions(state, situation = '') {
  const aiPeople = state.people.filter((p) => p.alive && !p.isPlayer);
  const roster = state.people.filter((p) => p.alive).map((p) => p.name).join('、');
  const sightOf = (p) => (p.role === 'wolf' && p.wolfForm ? 30 : p.lanternOn ? 8 : 2.5);
  const dist = (a, b) => Math.round(a.distanceTo(b));
  const houses = state.people.map((q) => `${q.isPlayer ? '旅人' : q.name}の家: 電気${q.houseLight ? '点' : '消'}${q.windowBroken ? '・窓破損' : ''}`).join(' / ');
  const status = aiPeople.map((p) => {
    const area = p.insideHouse ? (p.insideHouse === p ? '自宅の中' : `${p.insideHouse.isPlayer ? '旅人' : p.insideHouse.name}の家の中`) : p.sleeping ? '寝ている' : '外にいる';
    const alert = p.alert > 0 ? '警戒中（足音・気配に気づいた）' : '平常';
    const form = p.role === 'wolf' ? (p.wolfForm ? '狼の姿' : '人間の姿') : '';
    const seen = state.people
      .filter((q) => q !== p && q.alive && !q.insideHouse && q.mesh && p.mesh
        && q.mesh.position.distanceTo(p.mesh.position) <= sightOf(p))
      .map((q) => `${q.role === 'wolf' && q.wolfForm && p.role !== 'wolf' ? '正体不明の狼' : q.isPlayer ? '旅人' : q.name}（${dist(p.mesh.position, q.mesh.position)}m${q.role === 'wolf' && q.wolfForm ? '・狼の姿' : ''}・ランタン${q.lanternOn ? '点' : '消'}）`)
      .join('、') || 'なし';
    const places = p.mesh && p.home
      ? `自宅まで${dist(p.mesh.position, p.home)}m / 中央の鐘まで${Math.round(Math.hypot(p.mesh.position.x, p.mesh.position.z - 1))}m`
      : '';
    const cd = p.role === 'wolf' && p.attackCd > 0 ? ` / 襲撃クールダウン残り${Math.ceil(p.attackCd)}秒` : '';
    const visual = p.visualLog && p.visualLog.length ? ` / 直近の視覚・聴覚: ${p.visualLog.slice(-4).map((v) => v.text).join('、')}` : '';
    return `- ${p.name}: ${area} / ${alert} / 体力${Math.round(p.energy)} / ランタン${p.lanternOn ? '点灯' : '消灯'} / 自宅の電気${p.houseLight ? '点' : '消'} ${form} 現在の目標:${p.goal || '未定'} / 見えている相手: ${seen} / ${places}${cd}${visual}`;
  }).join('\n');
  const remain = state.nightTimer != null ? Math.max(0, Math.round(state.nightTimer)) : 40;
  const user = `霧の村の人狼ゲーム。${state.day}日目の夜。夜明けまで残り約${remain}秒。各自が実際に村を歩いて行動している。今この瞬間の目標を決める。
生存者: ${roster}
鐘の縄: ${state.bellRopeCut ? '切られている（鳴らせない）' : '無事'}
各家の状態（外から見える範囲）: ${houses}
${situation ? '状況: ' + situation + '\n' : ''}これまでの経緯:
${state.history.slice(-12).join('\n')}
登場人物（AI住民）:
${castLines(state, aiPeople)}
各人の現在の状態:
${status}

各AI住民の次の目標を、性格・役職・状況から判断して選ぶ。判断はあなた（実AI）が行う。移動・逃走・襲撃判定などの実行は現地の反射で即時に行われる。
goal（目標）:
- go-home: 自宅へ戻って中に入り、寝る（体力回復、安全。house_lightで電気を決める）
- go-house: 対象の家へ移動する（target_idに対象の名前）
- go-bell: 中央の鐘へ向かって鳴らす（襲撃に気づいた村人等。縄が切れていたら鳴らせない）
- cut-bell: 鐘の縄を切る（人狼のみ。中央付近で目撃されるリスクと引き換えに、鐘を封じる）
- break-in: 窓を割って対象の家へ侵入する（人狼のみ・狼の姿。target_idに対象の名前。破壊音で方角が伝わり、割れた窓が証拠になる）
- knock: 対象の家のドアをノックする（target_idに対象の名前。室内は誰か分からないまま開けるか決める。人狼は開けさせて襲う手もある）
- hide: 潜伏する（その場や物陰で様子を見る）
- stalk: 追跡する（人狼のみ。target_idに襲う相手の名前。忍び足で背後からなら無音、正面からの引っ掻きは叫ばれる。どちらも一撃。真占い・確白・議論をリードする人を狙う定石と護衛の読み、目撃リスクを踏まえる）
- guard-house: 守る相手の家前で見張る（護衛のみ。target_idに相手の名前）
- divine: 自宅に籠って占い道具で占う（占い師のみ。target_idに占う相手の名前）
- patrol: 村を見回る（目撃の可能性、疲労、襲われる危険）
各人は自分の記憶・視覚ログ・現在の見立て・今夜の計画を踏まえ、計画を続けるか変えるかも判断する。人狼は今夜必ず1人を殺すつもりで stalk / break-in / knock を選び、狼の姿（form: wolf）と消灯で獲物に近づくこと。獲物が家に籠ったら窓割りかノックで開けさせる。見えている相手と距離、警戒、クールダウン、自宅と鐘までの距離、家の電気と窓の状態を踏まえること。見えていない相手の居場所は分からない前提で判断すること。
あわせて各人について決める:
- stance: walk / sneak（忍び足、遅いが足音なし）/ dash（走る、速いが足音でバレる）
- lantern: on / off（消灯して紛れる。消した瞬間を見られると強く疑われる）
- house_light: on / off（在宅時の電気。窓明かりとして外から見え、アリバイ材料になる）
- form: 人狼のみ human / wolf。人狼以外は null
- inner_thought: 短い内心メモ（翌朝の振り返りと議論用。今夜の意図を1文で）
- knock_response: 自宅をノックされたら open（開ける）/ ignore（無視する）。誰が来たかは分からない前提で決める
JSONのみ返す: {"actions":[{"name":"名前","goal":"目標","target_id":"対象の名前またはnull","stance":"walk/sneak/dash","lantern":"onまたはoff","house_light":"onまたはoff","form":"human/wolf/null","inner_thought":"内心メモ","knock_response":"openまたはignore"}]}`;
  const images = aiPeople.flatMap((p) => (p.captures || []).slice(-1)).slice(0, 3);
  const out = await callGemini(SYSTEM_BASE, user, 1800, images, (o) => normalizeList(o, 'actions', ['action']));
  return out.actions;
}

// 朝のリフレクション: 視覚・聴覚ログと決定的瞬間の画像から、昨夜の要約と今日の方針を作る
export async function generateReflections(state) {
  const aiPeople = state.people.filter((p) => p.alive && !p.isPlayer);
  const deaths = (state.deathsTonight || []).map((p) => p.name).join('、') || 'なし';
  const blocks = aiPeople.map((p) => {
    const visual = (p.visualLog || []).slice(-10).map((v) => v.text).join('\n') || '（記録なし）';
    return `■ ${p.name}\n${castLines(state, [p])}\n昨夜の視覚・聴覚ログ:\n${visual}\n内心メモ: ${p.innerThought || '（なし）'}`;
  }).join('\n\n');
  const user = `霧の村の人狼ゲーム。${state.day}日目の朝。昨夜の犠牲者: ${deaths}。
これまでの経緯:
${state.history.slice(-14).join('\n')}

${blocks}

各AI住民について、自分の視覚・聴覚ログと記憶だけに基づいて朝の振り返りを作る。ログにない出来事を事実として捏造しない（人狼は嘘のアリバイ案を別に用意してよい）。暗闇で見えなかった対象は「人影」として扱う。家の電気・窓の破損・ノック・音の方角といった物理的な事実を重視する。
JSONのみ返す: {"reflections":[{"name":"名前","summary":"昨夜見たこと・聞いたことの要約を2文以内で","suspect":"怪しい人物とその理由を1文で","plan":"今日の議論方針を1文で（人狼は嘘のアリバイ案を含む）"}]}`;
  const images = aiPeople.flatMap((p) => (p.captures || []).slice(-1)).slice(0, 4);
  const out = await callGemini(SYSTEM_BASE, user, 1800, images, (o) => normalizeList(o, 'reflections', ['reflection']));
  return out.reflections;
}
