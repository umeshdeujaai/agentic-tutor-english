export default async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const {
      yearLevel = 3,
      studentName = 'Explorer',
      storySoFar = '',
      studentSentence = '',
      turnNumber = 1,
    } = await req.json();

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return new Response(JSON.stringify({ error: 'Missing GEMINI_API_KEY' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const prompt = `You are Robo-Tutor, an encouraging Australian primary school creative writing coach for ${studentName} (Year ${yearLevel}).
Story so far: "${storySoFar}"
${studentName}'s new sentence: "${studentSentence}"
Turn ${turnNumber} of 5.

Return valid JSON only with these exact keys:
- "praise": short 1-sentence praise for ${studentName}'s idea (under 18 words)
- "option_a_clean": ${studentName}'s sentence with spelling and grammar fixed cleanly
- "option_b_vivid": ${studentName}'s sentence upgraded with vivid, descriptive Year ${yearLevel} Australian storybook vocabulary
- "writer_tip": friendly 1-sentence tip explaining the grammar fix or vivid word upgrade (under 24 words)
- "next_story_beat": 1-2 engaging sentences continuing the story directly from ${studentName}'s sentence (under 30 words)
- "plot_twists": array of 2 short story-starter ideas (under 8 words each) for the next turn
- "power_words": array of 5 vivid verbs or adjectives (single words) fitting the next scene`;

    const baseUrl = apiKey.startsWith('AQ.')
      ? 'https://googleapis.com'
      : 'https://googleapis.com';

    const endpoint = baseUrl + '?key=' + encodeURIComponent(apiKey);

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });

    const rawBody = await res.text();
    if (!res.ok) {
      return new Response(
        JSON.stringify({ error: 'Gemini API failed', status: res.status, details: rawBody.slice(0, 300) }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const data = JSON.parse(rawBody);
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();

    return new Response(cleanedJson, {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: 'Story AI request failed', message: err?.message, cause: err?.cause?.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
