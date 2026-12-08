// FILE LOCATION IN YOUR REPO: netlify/functions/starter.ts
// Generates 3 brand-new, original story openings each time it is called.

const THEMES = [
    'a misty Queensland rainforest with a cassowary or platypus',
    'a red-dirt outback cattle station at sunset',
    'a Great Barrier Reef snorkelling trip with a curious turtle',
    'a Saturday cricket or footy final at a local oval',
    'a sleepy country town with a mysterious old bookshop',
    'a surf lifesaving carnival on a Gold Coast beach',
    'a bushwalk in the Blue Mountains with a lost map',
    'a Tasmanian forest with a talking wombat',
    'a backyard with a Hills Hoist, a lost thong and a cheeky possum',
    'a train trip across the Nullarbor Plain',
    'a school camp near a billabong at dawn',
    'a quiet Sydney Harbour ferry ride at sunrise',
    'a bushfire-recovery garden where green shoots are growing back',
    'a farmers market with a runaway pumpkin',
    'a mystery at the local swimming carnival',
    'a koala sanctuary at night with glowing fireflies',
  ];
  
  function pickThree<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, 3);
  }
  
  export default async (req: Request) => {
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
  
    if (req.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405 });
    }
  
    try {
      const { yearLevel = 3 } = await req.json();
  
      const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');
      if (!apiKey) return json({ error: 'Missing GEMINI_API_KEY' }, 500);
  
      const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
      const themes = pickThree(THEMES);
      const nonce = Math.random().toString(36).slice(2, 8);
  
      const prompt = `You are an award-winning Australian children's author writing story openings for Year ${yearLevel} students (age ${Number(yearLevel) + 5}-${Number(yearLevel) + 6}) to continue.
  
  Write 3 ORIGINAL story openings in the style of Australian children's literature (warm, funny, adventurous, vivid Australian setting). Use these three settings, one each:
  1. ${themes[0]}
  2. ${themes[1]}
  3. ${themes[2]}
  
  Rules:
  - Completely original characters and plots. Do NOT copy or retell any existing book, character or Dreaming story.
  - Each opening is 2 sentences, under 45 words total, and ends on a mystery or hook so the student wants to write what happens next.
  - Simple vocabulary suited to Year ${yearLevel}, but include one or two interesting words.
  - Variety token (ignore its meaning, just make the stories different from usual): ${nonce}
  
  Respond in strict JSON only, in this exact shape:
  {"starters":[{"title":"one emoji then 2-3 words","opening":"...","twists":["emoji + 5-8 word idea","emoji + 5-8 word idea"],"powerWords":["w1","w2","w3","w4","w5"]}, ... 3 items ...]}
  
  "powerWords" are exactly 5 vivid single lowercase verbs/adjectives/adverbs that fit that opening.`;
  
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 1.0 },
        }),
      });
  
      const raw = await res.text();
      if (!res.ok) {
        console.error('Gemini starter failed', res.status, raw.slice(0, 500));
        return json({ error: 'Gemini API failed', status: res.status, details: raw.slice(0, 300) }, 502);
      }
  
      const data = JSON.parse(raw);
      let text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      text = text.replace(/^```json\s*|^```\s*|```$/gm, '').trim();
      if (!text) return json({ error: 'Empty AI response' }, 502);
  
      return new Response(text, { headers: { 'Content-Type': 'application/json' } });
    } catch (err) {
      console.error('starter function error', err);
      return json({ error: 'Story starter request failed' }, 500);
    }
  };