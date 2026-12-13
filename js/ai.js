import { GEMINI_API_KEY, GEMINI_MODEL } from './config.js';

const MODELS = [GEMINI_MODEL, 'gemini-2.5-flash-lite', 'gemini-2.5-flash'].filter(Boolean);

async function callGemini(systemPrompt, userPrompt) {
  if (!GEMINI_API_KEY) throw new Error('NO_KEY');
  let lastErr = null;
  for (const model of [...new Set(MODELS)].slice(0, 2)) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.85,
              maxOutputTokens: 1400,
              responseMimeType: 'application/json',
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
        },
      );
      if (!res.ok) throw new Error('HTTP_' + res.status);
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      const m = text.match(/\{[\s\S]*\}/);
      if (!m) throw new Error('NO_JSON');
      return JSON.parse(m[0]);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('AI_FAILED');
}

const ROLE_JP = { wolf: '人狼', seer: '占い師', guard: '護衛', hunter: '狩人', villager: '村人' };

// 1ラウンド分の議論発言＋投票先を全AI分まとめて生成する
export async function generateDiscussion(state) {
  const alive = state.people.filter((p) => p.alive);
  const aiPeople = alive.filter((p) => !p.isPlayer);
  const roster = alive.map((p) => p.name).join('、');
  const cast = aiPeople
    .map((p) => {
      const secret =
        p.role === 'wolf'
          ? `相方の人狼は${state.people.find((q) => q.role === 'wolf' && q !== p)?.name}。正体を隠し、村人のふりをして疑いを逸らす。嘘をついてよい。`
          : p.role === 'seer' && p.knowledge.length
            ? `占い結果: ${p.knowledge.join(' / ')}。公表するかは自分で判断。`
            : '特別な情報はない。';
      const wit = p.witnesses && p.witnesses.length
        ? ` 夜の目撃（本人のみ知る。公表するかは自分で判断。人狼なら嘘に混ぜてもよい）: ${p.witnesses.slice(-3).join(' / ')}`
        : '';
      const tired = p.energy != null && p.energy < 45 ? ' 昨夜あまり寝ておらず疲れている（発言に眠気・苛立ちが混ざる）' : '';
      return `- ${p.name}（${p.age}歳・${p.job}）性格:${p.personality} 口調:${p.speech} 一人称:${p.pronoun} 役職:${ROLE_JP[p.role]} ${secret}${wit}${tired} 現在の疑い:${p.suspicion}`;
    })
    .join('\n');
  const system =
    'あなたは人狼ゲームの住民たちを演じる。各自の性格・口調・一人称を守り、人間らしい短い発言（1〜3文）をする。' +
    '推理は具体的に「誰をなぜ疑うか」を含める。人狼は嘘をつき、疑いを他人へ逸らす。占い師は結果を出すか伏せるか判断する。' +
    '全員が同じ結論に寄らないこと。迷い・反論・感情の揺れを入れる。ゲームのメタ発言（AI、プロンプト等）は禁止。';
  const user = `霧の村の人狼ゲーム。${state.day}日目の昼、公民館で議論している。
生存者: ${roster}
これまでの経緯:
${state.history.slice(-14).join('\n') || '（1日目の夜が明けた。処刑投票はまだ行われていない）'}
${state.playerSaid ? `プレイヤー（${state.playerName}）の発言: 「${state.playerSaid}」\nこれへの反応も含めること。` : ''}
登場人物（AI住民）:
${cast}

各AI住民が順に1回ずつ発言し、最後に投票先を決める。投票は自分の疑いと発言内容に整合させる（人狼は相方に投票しない）。
JSONのみ返す: {"statements":[{"name":"名前","text":"発言","vote":"投票先の名前"}]}`;
  const out = await callGemini(system, user);
  if (!Array.isArray(out.statements) || !out.statements.length) throw new Error('EMPTY');
  return out.statements;
}

// 通信失敗時の予備（完成品として使わない）
export function fallbackDiscussion(state) {
  const alive = state.people.filter((p) => p.alive && !p.isPlayer);
  const targets = state.people.filter((p) => p.alive);
  return alive.map((p, i) => {
    const t = targets[(i + 2) % targets.length];
    return {
      name: p.name,
      text: `昨夜の様子からして、${t.name}がどうも怪しい気がするんだ。理由はうまく言えないけどね。`,
      vote: t.name === p.name ? targets[0].name : t.name,
    };
  });
}
