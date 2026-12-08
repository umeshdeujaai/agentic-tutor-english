import React, { useEffect, useState } from 'react';

interface StoryEntry {
  author: 'robo' | 'student';
  text: string;
  original?: string;
}

interface PendingChoice {
  praise: string;
  original: string;
  options: [string, string];
  tip: string;
  nextBeat: string;
  nextTwists: string[];
  nextPowerWords: string[];
  starsEarned: number;
}

interface StoryStarter {
  title: string;
  opening: string;
  twists: string[];
  powerWords: string[];
}

// Practice-mode starters: only used if the AI story service can't be reached.
const FALLBACK_STARTERS: StoryStarter[] = [
  {
    title: '🧭 Rainforest Compass',
    opening:
      'Deep in a misty Queensland rainforest, a curious platypus discovered a glowing golden compass tucked inside a hollow gum tree.',
    twists: [
      '🔍 Follow where the glowing needle points',
      '🗣️ Ask a nearby kookaburra about the compass',
    ],
    powerWords: ['glistening', 'scurried', 'mysteriously', 'towering', 'peered'],
  },
  {
    title: '🦘 Outback Backpack',
    opening:
      'At sunset on a red-dirt outback station, Mia spotted a baby kangaroo wearing a tiny silver backpack.',
    twists: [
      '🎒 Peek inside the tiny silver backpack',
      '👣 Follow the kangaroo tracks toward the creek',
    ],
    powerWords: ['bounded', 'shimmering', 'cautiously', 'crimson', 'whispered'],
  },
  {
    title: '🏏 Gabba Mascot Mystery',
    opening:
      'Just before the big Saturday cricket final in Brisbane, the team mascot vanished—leaving behind a trail of glittering eucalyptus leaves.',
    twists: [
      '🍃 Follow the glittering leaves into the tunnel',
      '📣 Gather the team to search the grandstand',
    ],
    powerWords: ['sprinted', 'sparkling', 'suddenly', 'investigated', 'echoed'],
  },
];

// Make sure whatever the AI sends back is safe to use.
function cleanStarters(raw: any): StoryStarter[] {
  const list = Array.isArray(raw?.starters) ? raw.starters : [];
  return list
    .filter(
      (s: any) =>
        s &&
        typeof s.title === 'string' &&
        typeof s.opening === 'string' &&
        s.opening.trim().length > 10 &&
        Array.isArray(s.twists) &&
        s.twists.length >= 2 &&
        Array.isArray(s.powerWords) &&
        s.powerWords.length >= 3
    )
    .slice(0, 3)
    .map((s: any) => ({
      title: s.title.trim(),
      opening: s.opening.trim(),
      twists: s.twists.slice(0, 2).map((t: any) => String(t)),
      powerWords: s.powerWords.slice(0, 5).map((w: any) => String(w).toLowerCase()),
    }));
}

export default function EnglishStudio({
  studentName = 'Explorer',
  yearLevel = 3,
}: {
  studentName?: string;
  yearLevel?: number;
}) {
  const [starters, setStarters] = useState<StoryStarter[]>(FALLBACK_STARTERS);
  const [startersLoading, setStartersLoading] = useState(false);
  const [startersSource, setStartersSource] = useState<'ai' | 'practice'>('practice');
  const [notice, setNotice] = useState('');

  const [starterIdx, setStarterIdx] = useState(0);
  const [story, setStory] = useState<StoryEntry[]>([
    { author: 'robo', text: FALLBACK_STARTERS[0].opening },
  ]);
  const [inputSentence, setInputSentence] = useState('');
  const [pendingChoice, setPendingChoice] = useState<PendingChoice | null>(null);
  const [plotTwists, setPlotTwists] = useState<string[]>(FALLBACK_STARTERS[0].twists);
  const [powerWords, setPowerWords] = useState<string[]>(FALLBACK_STARTERS[0].powerWords);
  const [usedWordsInTurn, setUsedWordsInTurn] = useState<string[]>([]);
  const [stars, setStars] = useState(0);
  const [totalVividWords, setTotalVividWords] = useState(0);
  const [turn, setTurn] = useState(1);
  const [isChapterComplete, setIsChapterComplete] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);

  // ---------- Voice settings ----------
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceName, setVoiceName] = useState('');
  const [kidMode, setKidMode] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Load available voices and auto-pick the most natural Australian one
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;

    const loadVoices = () => {
      const all = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
      setVoices(all);
      setVoiceName((current) => {
        if (current && all.some((v) => v.name === current)) return current;
        const pick =
          all.find((v) => v.lang === 'en-AU' && /natural|online/i.test(v.name)) ||
          all.find((v) => v.lang === 'en-AU') ||
          all.find((v) => /natural|online/i.test(v.name)) ||
          all[0];
        return pick ? pick.name : '';
      });
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis.cancel();
    };
  }, []);

  const stopSpeaking = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  // Speaks text sentence-by-sentence (sounds more natural and avoids browsers cutting off long text)
  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    const kidVoice = voices.find((v) => /junior/i.test(v.name));
const chosen =
  kidMode && kidVoice ? kidVoice : voices.find((v) => v.name === voiceName);
    const sentences = text.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) || [text];

    sentences.forEach((sentence, i) => {
      const utter = new SpeechSynthesisUtterance(sentence);
      if (chosen) {
        utter.voice = chosen;
        utter.lang = chosen.lang;
      } else {
        utter.lang = 'en-AU';
      }
      // Kid mode: higher pitch + slightly quicker, livelier pace.
      // Questions and exclamations get extra pitch for an excited, expressive feel.
      const excited = /!$/.test(sentence);
      const question = /\?$/.test(sentence);
      utter.pitch = kidMode ? Math.min(2, 1.45 + (excited ? 0.15 : 0) + (question ? 0.1 : 0)) : 1;
      utter.rate = kidMode ? (excited ? 1.08 : 1.02) : 0.96;
      utter.volume = 1;

      if (i === 0) utter.onstart = () => setIsSpeaking(true);
      if (i === sentences.length - 1) {
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
      }
      window.speechSynthesis.speak(utter);
    });
  };

  // Load a fresh set of AI-written Australian story starters
  const loadStarters = async () => {
    setStartersLoading(true);
    setNotice('');
    try {
      const res = await fetch('/.netlify/functions/starter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ yearLevel }),
      });
      if (!res.ok) throw new Error(`Starter request failed (${res.status})`);
      const data = await res.json();
      const fresh = cleanStarters(data);
      if (fresh.length < 1) throw new Error('No usable starters returned');

      setStarters(fresh);
      setStartersSource('ai');
      applyStarter(fresh, 0, false);
    } catch (err) {
      console.error('Could not load AI story starters:', err);
      setStarters(FALLBACK_STARTERS);
      setStartersSource('practice');
      setNotice('📴 Fresh stories are unavailable right now, so we are using practice stories.');
      applyStarter(FALLBACK_STARTERS, 0, false);
    } finally {
      setStartersLoading(false);
    }
  };

  // Reset the storybook to a chosen starter
  const applyStarter = (list: StoryStarter[], index: number, speak: boolean) => {
    const s = list[index] || list[0];
    setStarterIdx(index);
    setStory([{ author: 'robo', text: s.opening }]);
    setPlotTwists(s.twists);
    setPowerWords(s.powerWords);
    setPendingChoice(null);
    setUsedWordsInTurn([]);
    setTurn(1);
    setStars(0);
    setTotalVividWords(0);
    setIsChapterComplete(false);
    setInputSentence('');
    if (speak) speakText(s.opening);
  };

  // Load new stories on first open and whenever the year level changes
  useEffect(() => {
    loadStarters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearLevel]);

  const handleVoiceInput = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice input works best in Chrome or Edge—feel free to type your sentence below!');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-AU';
    recognition.interimResults = false;
    setIsListening(true);

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputSentence((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.start();
  };

  const handleAddPowerWord = (word: string) => {
    setInputSentence((prev) => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed} ${word}` : word;
    });
    if (!usedWordsInTurn.includes(word)) {
      setUsedWordsInTurn((prev) => [...prev, word]);
    }
  };

  const handleUseTwist = (twist: string) => {
    const cleanPrompt = twist.replace(/^[^a-zA-Z]+/, '').trim();
    setInputSentence(`I decided to ${cleanPrompt.charAt(0).toLowerCase() + cleanPrompt.slice(1)} `);
  };

  const handleSubmitSentence = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputSentence.trim();
    if (!clean || isLoading || pendingChoice) return;

    setIsLoading(true);
    setNotice('');
    const storySoFar = story.map((s) => s.text).join(' ');
    const matchedWords = powerWords.filter((w) =>
      clean.toLowerCase().includes(w.toLowerCase())
    );
    const uniqueBonusWords = Array.from(new Set([...usedWordsInTurn, ...matchedWords]));
    const turnStars = 2 + uniqueBonusWords.length * 2;

    try {
      const res = await fetch('/.netlify/functions/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          yearLevel,
          studentName,
          storySoFar,
          studentSentence: clean,
          turnNumber: turn,
          usedPowerWords: uniqueBonusWords,
        }),
      });
      if (!res.ok) throw new Error(`AI request failed (${res.status})`);
      const data = await res.json();

      const opt0 =
        Array.isArray(data.upgrade_options) && data.upgrade_options[0]
          ? data.upgrade_options[0]
          : clean.charAt(0).toUpperCase() + clean.slice(1);
      const opt1 =
        Array.isArray(data.upgrade_options) && data.upgrade_options[1]
          ? data.upgrade_options[1]
          : opt0;

      const choicePayload: PendingChoice = {
        praise: data.praise || 'Awesome storytelling move!',
        original: clean,
        options: [opt0, opt1],
        tip:
          data.writer_tip ||
          'Strong describing words help readers picture the scene in their minds!',
        nextBeat:
          data.next_story_beat ||
          'Suddenly, a rustle in the gum leaves revealed a surprising new clue!',
        nextTwists:
          Array.isArray(data.plot_twists) && data.plot_twists.length >= 2
            ? data.plot_twists.slice(0, 2)
            : [
                '🔍 Look closer at the mysterious clue',
                '📣 Call out to see who is hiding nearby',
              ],
        nextPowerWords:
          Array.isArray(data.next_power_words) && data.next_power_words.length >= 3
            ? data.next_power_words.slice(0, 5)
            : ['dazzling', 'tiptoed', 'curiously', 'ancient', 'leapt'],
        starsEarned: turnStars,
      };

      setPendingChoice(choicePayload);
      setTotalVividWords((prev) => prev + uniqueBonusWords.length);
      speakText(`${choicePayload.praise} Pick which sentence upgrade you like best for our storybook!`);
    } catch (err) {
      console.error('Tutor call failed:', err);
      setNotice('📴 Robo-Tutor could not be reached, so this turn is in practice mode.');
      const capitalized =
        clean.charAt(0).toUpperCase() +
        clean.slice(1) +
        (/[.!?]$/.test(clean) ? '' : '.');
      const fallbackChoice: PendingChoice = {
        praise: 'Great imagination! Let us polish that sentence together.',
        original: clean,
        options: [
          capitalized,
          capitalized.replace(/\.$/, ' with wide, excited eyes!'),
        ],
        tip: 'Starting with a capital letter and adding vivid detail makes your writing shine!',
        nextBeat:
          'Just then, the ground gave a gentle rumble and a hidden pathway opened ahead!',
        nextTwists: [
          '🔦 Step bravely onto the hidden pathway',
          '🗺️ Check the map before taking another step',
        ],
        nextPowerWords: ['bravely', 'glowing', 'whispered', 'discovered', 'swiftly'],
        starsEarned: turnStars,
      };
      setPendingChoice(fallbackChoice);
      setTotalVividWords((prev) => prev + uniqueBonusWords.length);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePickUpgrade = (chosenSentence: string, bonusForVivid: number) => {
    if (!pendingChoice) return;
    const totalEarned = pendingChoice.starsEarned + bonusForVivid;

    setStory((prev) => [
      ...prev,
      { author: 'student', text: chosenSentence, original: pendingChoice.original },
      { author: 'robo', text: pendingChoice.nextBeat },
    ]);
    setStars((s) => s + totalEarned);
    setPlotTwists(pendingChoice.nextTwists);
    setPowerWords(pendingChoice.nextPowerWords);
    setUsedWordsInTurn([]);
    setInputSentence('');

    const nextBeatToSpeak = pendingChoice.nextBeat;
    setPendingChoice(null);

    if (turn >= 5) {
      setIsChapterComplete(true);
      speakText(`${nextBeatToSpeak} Congratulations ${studentName}, you completed Chapter 1!`);
    } else {
      setTurn((t) => t + 1);
      speakText(nextBeatToSpeak);
    }
  };

  // Start a different story from the current set (or a fresh set when we reach the end)
  const startNewStory = (index: number) => {
    applyStarter(starters, index, true);
  };

  return (
    <div
      style={{
        maxWidth: 820,
        margin: '0 auto',
        padding: '16px 24px 48px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        color: '#0f172a',
      }}
    >
      {/* Top Status & Rewards Banner */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          background: '#ffffff',
          border: '2px solid #e2e8f0',
          borderRadius: 16,
          padding: '14px 18px',
          marginBottom: 16,
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 22 }}>
            📚 Robo-Tutor Story Studio · Year {yearLevel}
          </h2>
          <div style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>
            Co-writing with <strong>{studentName}</strong> · Turn {turn} of 5
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div
            style={{
              background: '#fef3c7',
              border: '1px solid #f59e0b',
              color: '#92400e',
              padding: '6px 12px',
              borderRadius: 999,
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            ⭐ {stars} Stars
          </div>
          <div
            style={{
              background: '#e0f2fe',
              border: '1px solid #38bdf8',
              color: '#075985',
              padding: '6px 12px',
              borderRadius: 999,
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            ✨ {totalVividWords} Power Words
          </div>
        </div>
      </div>

      {/* Offline / practice-mode notice */}
      {notice && (
        <div
          style={{
            background: '#fff7ed',
            border: '1px solid #fdba74',
            color: '#9a3412',
            borderRadius: 12,
            padding: '8px 14px',
            fontSize: 13,
            marginBottom: 12,
          }}
        >
          {notice}
        </div>
      )}

      {/* Story Starter Selector, Fresh Stories & Read Aloud */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          marginBottom: 16,
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        {starters.map((starter, idx) => (
          <button
            key={`${starter.title}-${idx}`}
            onClick={() => startNewStory(idx)}
            disabled={startersLoading}
            style={{
              padding: '8px 14px',
              borderRadius: 10,
              border: starterIdx === idx ? '2px solid #2563eb' : '1px solid #cbd5e1',
              background: starterIdx === idx ? '#eff6ff' : '#ffffff',
              fontWeight: starterIdx === idx ? 700 : 500,
              cursor: startersLoading ? 'wait' : 'pointer',
              opacity: startersLoading ? 0.6 : 1,
            }}
          >
            {starter.title}
          </button>
        ))}
        <button
          onClick={loadStarters}
          disabled={startersLoading}
          style={{
            padding: '8px 14px',
            borderRadius: 10,
            border: '1px dashed #6366f1',
            background: '#eef2ff',
            color: '#3730a3',
            fontWeight: 700,
            cursor: startersLoading ? 'wait' : 'pointer',
          }}
        >
          {startersLoading ? '⏳ Writing new stories...' : '🔄 Fresh Stories'}
        </button>
        <div
          style={{
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap',
            alignItems: 'center',
            marginLeft: 'auto',
          }}
        >
          {voices.length > 0 && (
            <select
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              title="Choose a voice"
              style={{
                padding: '8px 10px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                fontSize: 13,
                maxWidth: 220,
              }}
            >
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name.replace(/^Microsoft\s+/, '').replace(/^Google\s+/, '')}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => setKidMode((k) => !k)}
            title="Makes the voice higher and more playful"
            style={{
              padding: '8px 14px',
              borderRadius: 10,
              border: kidMode ? '2px solid #f59e0b' : '1px solid #cbd5e1',
              background: kidMode ? '#fef3c7' : '#ffffff',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {kidMode ? '🧒 Kid voice: on' : '🧒 Kid voice: off'}
          </button>
          <button
            onClick={() =>
              isSpeaking ? stopSpeaking() : speakText(story.map((s) => s.text).join(' '))
            }
            style={{
              padding: '8px 14px',
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              background: isSpeaking ? '#fee2e2' : '#ffffff',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {isSpeaking ? '⏹️ Stop' : '🔊 Read Full Story'}
          </button>
        </div>
      </div>

      {startersSource === 'ai' && !startersLoading && (
        <div style={{ fontSize: 12, color: '#64748b', margin: '-8px 0 12px' }}>
          ✨ These story openings were freshly written for Year {yearLevel} in the style of
          Australian children's books.
        </div>
      )}

      {/* Interactive Storybook Pages */}
      <div
        style={{
          background: '#fffdf7',
          border: '2px solid #e2d9c5',
          borderRadius: 18,
          padding: 22,
          marginBottom: 18,
          lineHeight: 1.75,
          fontSize: 16,
          opacity: startersLoading ? 0.6 : 1,
        }}
      >
        {story.map((entry, i) => (
          <p
            key={i}
            style={{
              margin: '0 0 12px 0',
              background: entry.author === 'student' ? '#fef3c7' : 'transparent',
              padding: entry.author === 'student' ? '8px 12px' : 0,
              borderRadius: 10,
              fontWeight: entry.author === 'student' ? 600 : 400,
              borderLeft: entry.author === 'student' ? '4px solid #f59e0b' : 'none',
            }}
          >
            {entry.author === 'student' ? `✍️ ${entry.text}` : `🤖 ${entry.text}`}
          </p>
        ))}
      </div>

      {/* INTERACTION 1: Interactive Sentence Upgrade Picker (appears after student submits) */}
      {pendingChoice && (
        <div
          style={{
            background: '#ecfdf5',
            border: '2px solid #10b981',
            borderRadius: 16,
            padding: 18,
            marginBottom: 18,
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 16, color: '#065f46' }}>
            🎉 {pendingChoice.praise}
          </div>
          <div style={{ fontSize: 13, color: '#047857', margin: '6px 0 12px' }}>
            💡 <strong>Writer's Tip:</strong> {pendingChoice.tip}
          </div>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>
            Tap the version you want to lock into our storybook:
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            <button
              onClick={() => handlePickUpgrade(pendingChoice.options[0], 0)}
              style={{
                textAlign: 'left',
                padding: '12px 14px',
                borderRadius: 12,
                border: '2px solid #6ee7b7',
                background: '#ffffff',
                cursor: 'pointer',
                fontSize: 15,
              }}
            >
              <strong>Option A (Clean Fix · +{pendingChoice.starsEarned} ⭐):</strong>{' '}
              "{pendingChoice.options[0]}"
            </button>

            <button
              onClick={() => handlePickUpgrade(pendingChoice.options[1], 1)}
              style={{
                textAlign: 'left',
                padding: '12px 14px',
                borderRadius: 12,
                border: '2px solid #059669',
                background: '#f0fdf4',
                cursor: 'pointer',
                fontSize: 15,
              }}
            >
              <strong>
                Option B (Vivid Literature Boost · +{pendingChoice.starsEarned + 1} ⭐):
              </strong>{' '}
              "{pendingChoice.options[1]}"
            </button>
          </div>
        </div>
      )}

      {/* Chapter Finale Celebration Card */}
      {isChapterComplete && !pendingChoice && (
        <div
          style={{
            background: 'linear-gradient(135deg, #fef3c7, #fde68a)',
            border: '2px solid #f59e0b',
            borderRadius: 18,
            padding: 22,
            marginBottom: 18,
            textAlign: 'center',
          }}
        >
          <h3 style={{ margin: '0 0 8px' }}>
            🏆 Chapter 1 Complete, {studentName}!
          </h3>
          <p style={{ margin: '0 0 14px' }}>
            You earned <strong>{stars} Stars</strong> and used{' '}
            <strong>{totalVividWords} Power Words</strong> in your adventure!
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => window.print()}
              style={{
                padding: '10px 16px',
                borderRadius: 10,
                background: '#0f172a',
                color: '#ffffff',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              🖨️ Print / Save My Storybook
            </button>
            <button
              onClick={() => {
                // Next story in this set; after the last one, write a brand-new set
                if (starterIdx + 1 < starters.length) {
                  startNewStory(starterIdx + 1);
                } else {
                  loadStarters();
                }
              }}
              style={{
                padding: '10px 16px',
                borderRadius: 10,
                background: '#10b981',
                color: '#ffffff',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              📖 Start Next Adventure
            </button>
          </div>
        </div>
      )}

      {/* Active Turn Controls: Plot Twist Cards + Power Word Chips + Voice/Text Input */}
      {!pendingChoice && !isChapterComplete && (
        <div
          style={{
            background: '#ffffff',
            border: '2px solid #e2e8f0',
            borderRadius: 16,
            padding: 16,
          }}
        >
          {/* INTERACTION 2: Plot Twist Idea Cards */}
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', marginBottom: 6 }}>
              🧭 NEED AN IDEA? TAP A PLOT TWIST TO START YOUR SENTENCE:
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {plotTwists.map((twist, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleUseTwist(twist)}
                  style={{
                    padding: '7px 12px',
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {twist}
                </button>
              ))}
            </div>
          </div>

          {/* INTERACTION 3: Power Word Booster Chips */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', marginBottom: 6 }}>
              ✨ TAP POWER WORDS TO INSERT THEM (+2 BONUS STARS EACH):
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {powerWords.map((word) => {
                const isUsed =
                  usedWordsInTurn.includes(word) ||
                  inputSentence.toLowerCase().includes(word.toLowerCase());
                return (
                  <button
                    key={word}
                    type="button"
                    onClick={() => handleAddPowerWord(word)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 999,
                      border: isUsed ? '2px solid #10b981' : '1px dashed #6366f1',
                      background: isUsed ? '#d1fae5' : '#eef2ff',
                      color: isUsed ? '#065f46' : '#3730a3',
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    {isUsed ? `✓ ${word}` : `+ ${word}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* INTERACTION 4: Voice or Text Sentence Input */}
          <form onSubmit={handleSubmitSentence} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleVoiceInput}
              style={{
                padding: '12px 16px',
                borderRadius: 12,
                background: isListening ? '#ef4444' : '#3b82f6',
                color: '#fff',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              {isListening ? '🛑 Listening...' : '🎙️ Speak'}
            </button>
            <input
              value={inputSentence}
              onChange={(e) => setInputSentence(e.target.value)}
              placeholder="Say or type what happens next..."
              style={{
                flex: 1,
                minWidth: 220,
                padding: '12px 14px',
                borderRadius: 12,
                border: '2px solid #cbd5e1',
                fontSize: 16,
              }}
            />
            <button
              type="submit"
              disabled={isLoading || startersLoading || !inputSentence.trim()}
              style={{
                padding: '12px 20px',
                borderRadius: 12,
                background:
                  isLoading || startersLoading || !inputSentence.trim() ? '#94a3b8' : '#10b981',
                color: '#fff',
                fontWeight: 700,
                border: 'none',
                cursor:
                  isLoading || startersLoading || !inputSentence.trim()
                    ? 'not-allowed'
                    : 'pointer',
              }}
            >
              {isLoading ? 'Polishing...' : 'Add to Story ✨'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
