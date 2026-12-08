// FILE LOCATION IN YOUR REPO: netlify/functions/tutor.ts

export default async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });

  try {
    const {
      yearLevel = 3,
      studentName = 'Explorer',
      storySoFar = '',
      studentSentence = '',
      turnNumber = 1,
      usedPowerWords = [],
    } = await req.json();

    // trim() + quote strip protects against stray spaces/quotes pasted into the env var
    const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');
    if (!apiKey) return json({ error: 'Missing GEMINI_API_KEY' }, 500);

    // Change the model in Netlify (GEMINI_MODEL) without touching code if Google retires it again
    const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();

    const prompt = `You are Robo-Tutor, an inspiring Australian primary school creative writing coach for ${studentName} (Year ${yearLevel}).
Story so far:
"${storySoFar}"

${studentName}'s new sentence:
"${studentSentence}"

Power words used in this turn: ${JSON.stringify(usedPowerWords)}.
Turn ${turnNumber} of 5.

Respond in strict JSON with these exact fields:
1. "praise": Warm 1-sentence praise celebrating ${studentName}'s creative idea (under 20 words).
2. "upgrade_options": Array of exactly 2 strings. Option 0 is a gentle grammar-corrected version keeping ${studentName}'s words close to original; Option 1 is a vivid Australian literature upgrade using stronger verbs/adjectives while keeping ${studentName}'s exact meaning.
3. "writer_tip": Friendly 1-sentence explanation of the grammar fix or vivid word upgrade so ${studentName} learns why it shines (under 25 words).
4. "next_story_beat": Continue the adventure in 1-2 engaging sentences (under 30 words) using relatable Australian imagery, ending with an exciting hook for ${studentName}'s next turn (or a celebratory ending if turnNumber is 5).
5. "plot_twists": Array of exactly 2 short clickable direction ideas (each 5-8 words with a leading emoji, e.g. "🔍 Inspect the glowing golden needle") for ${studentName}'s next turn.
6. "next_power_words": Array of exactly 5 vivid, age-appropriate verbs or adjectives (single lowercase words, e.g. ["scurried", "shimmering", "cautiously", "bounded", "mysterious"]) that fit the next scene.`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });

    const raw = await res.text();
    if (!res.ok) {
      console.error('Gemini failed', res.status, raw.slice(0, 500));
      return json({ error: 'Gemini API failed', status: res.status, details: raw.slice(0, 300) }, 502);
    }

    const data = JSON.parse(raw);
    let text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    text = text.replace(/^```json\s*|^```\s*|```$/gm, '').trim();
    if (!text) {
      console.error('Empty Gemini response', raw.slice(0, 500));
      return json({ error: 'Empty AI response' }, 502);
    }

    return new Response(text, { headers: { 'Content-Type': 'application/json' } });
  } catch (err) {
    console.error('tutor function error', err);
    return json({ error: 'Story AI request failed' }, 500);
  }
};