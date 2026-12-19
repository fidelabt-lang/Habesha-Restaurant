import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, HelpCircle, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { Language, TEXT } from '../i18n/translations';

interface HospitalityGamesProps {
  language: Language;
}

type GameMode = 'memory' | 'tictactoe' | 'word';

interface MemoryCard {
  uid: number;
  pairId: string;
  symbol: string;
  labelEn: string;
  labelAm: string;
  flipped: boolean;
  matched: boolean;
}

const MEMORY_PAIRS = [
  { pairId: 'steak', symbol: '🥩', labelEn: 'Wagyu', labelAm: 'ዋጊው ስጋ' },
  { pairId: 'coffee', symbol: '☕', labelEn: 'Cortado', labelAm: 'ኮርታዶ ቡና' },
  { pairId: 'citrus', symbol: '🍊', labelEn: 'Spritz', labelAm: 'ብርቱካን መጠጥ' },
  { pairId: 'fish', symbol: '🐟', labelEn: 'Sea Bass', labelAm: 'ሲ ባስ ዓሣ' },
  { pairId: 'wine', symbol: '🍷', labelEn: 'Barolo', labelAm: 'ባሮሎ ወይን' },
  { pairId: 'matcha', symbol: '🍵', labelEn: 'Matcha', labelAm: 'ማቻ ሻይ' },
  { pairId: 'cheese', symbol: '🧀', labelEn: 'Burrata', labelAm: 'ቡራታ አይብ' },
  { pairId: 'tart', symbol: '🍫', labelEn: 'Cacao Tart', labelAm: 'ቸኮሌት ታርት' },
];

interface WordPrompt {
  id: string;
  answerEn: string;
  answerAm: string;
  clueEn: string;
  clueAm: string;
  categoryEn: string;
  categoryAm: string;
}

const WORD_PUZZLES: WordPrompt[] = [
  {
    id: 'w_cortado',
    answerEn: 'CORTADO',
    answerAm: 'ኮርታዶ',
    clueEn: 'Double-shot Ethiopian espresso cut with velvety warm microfoam.',
    clueAm: 'በድርብ የኢትዮጵያ ኤስፕሬሶ እና በለስላሳ ወተት የሚዘጋጅ ትኩስ መጠጥ።',
    categoryEn: 'Hot Drinks',
    categoryAm: 'ትኩስ መጠጦች',
  },
  {
    id: 'w_burrata',
    answerEn: 'BURRATA',
    answerAm: 'ቡራታ',
    clueEn: 'Hand-pulled creamy Italian cheese served with roasted figs & pistachios.',
    clueAm: 'ከተጠበሰ በለስ እና ፒስታቺዮ ጋር የሚቀርብ ክሬማማ አይብ።',
    categoryEn: 'Starters',
    categoryAm: 'መክፈቻ',
  },
  {
    id: 'w_wagyu',
    answerEn: 'WAGYU',
    answerAm: 'ዋጊው',
    clueEn: 'Marbled prime bavette seared over 750°F California white oak embers.',
    clueAm: 'በነጭ ኦክ እሳት የሚጠበስ ምርጥ ስጋ።',
    categoryEn: 'Wood-Fired',
    categoryAm: 'በእንጨት እሳት',
  },
  {
    id: 'w_matcha',
    answerEn: 'MATCHA',
    answerAm: 'ማቻ',
    clueEn: 'First-harvest Uji green tea whisked with steamed oat milk.',
    clueAm: 'በሞቀ ወተት የሚዘጋጅ የጃፓን አረንጓዴ ሻይ።',
    categoryEn: 'Hot Drinks',
    categoryAm: 'ትኩስ መጠጦች',
  },
  {
    id: 'w_barolo',
    answerEn: 'BAROLO',
    answerAm: 'ባሮሎ',
    clueEn: '2019 Serralunga Nebbiolo red wine poured from our cellar.',
    clueAm: 'ከወይን ማከማቻችን የሚቀዳ ምርጥ የኔቢዮሎ ቀይ ወይን።',
    categoryEn: 'Cellar & Bar',
    categoryAm: 'ባር እና ወይን',
  },
];

function shuffleCards(): MemoryCard[] {
  const deck = [...MEMORY_PAIRS, ...MEMORY_PAIRS].map((item, idx) => ({
    uid: idx,
    pairId: item.pairId,
    symbol: item.symbol,
    labelEn: item.labelEn,
    labelAm: item.labelAm,
    flipped: false,
    matched: false,
  }));
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function checkWinner(board: Array<'X' | 'O' | null>): { winner: 'X' | 'O' | 'DRAW' | null; line: number[] } {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: [a, b, c] };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'DRAW', line: [] };
  }
  return { winner: null, line: [] };
}

function pickBotMove(board: Array<'X' | 'O' | null>, smart: boolean): number {
  const empty = board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (empty.length === 0) return -1;
  if (!smart) {
    return empty[Math.floor(Math.random() * empty.length)];
  }
  // Win if possible
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = 'O';
    if (checkWinner(copy).winner === 'O') return idx;
  }
  // Block player X win
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = 'X';
    if (checkWinner(copy).winner === 'X') return idx;
  }
  // Center or corners priority
  if (board[4] === null) return 4;
  const corners = [0, 2, 6, 8].filter((c) => board[c] === null);
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
  return empty[0];
}

function scrambleWord(word: string): string {
  const chars = Array.from(word);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join(' ');
}

export const HospitalityGames: React.FC<HospitalityGamesProps> = ({ language }) => {
  const t = TEXT[language];
  const [activeGame, setActiveGame] = useState<GameMode>('memory');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playTone = useCallback(
    (freq: number, durationMs = 90, type: OscillatorType = 'sine') => {
      if (!soundEnabled || typeof window === 'undefined') return;
      try {
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtor();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + durationMs / 1000);
      } catch {
        // Ignore audio context errors when blocked
      }
    },
    [soundEnabled]
  );

  // --- GAME 1: CHEF MEMORY MATCH ---
  const [cards, setCards] = useState<MemoryCard[]>(() => shuffleCards());
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [memoryMoves, setMemoryMoves] = useState(0);
  const [memoryLocked, setMemoryLocked] = useState(false);
  const [bestMoves, setBestMoves] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem('vespera_memory_best_v1');
    return raw ? Number(raw) : null;
  });

  const matchedPairsCount = useMemo(
    () => cards.filter((c) => c.matched).length / 2,
    [cards]
  );
  const memoryComplete = matchedPairsCount === MEMORY_PAIRS.length;

  useEffect(() => {
    if (memoryComplete && memoryMoves > 0) {
      playTone(660, 140, 'triangle');
      setBestMoves((prev) => {
        const next = prev === null || memoryMoves < prev ? memoryMoves : prev;
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('vespera_memory_best_v1', String(next));
        }
        return next;
      });
    }
  }, [memoryComplete, memoryMoves, playTone]);

  const restartMemory = () => {
    setCards(shuffleCards());
    setFlippedIndices([]);
    setMemoryMoves(0);
    setMemoryLocked(false);
    playTone(440, 70);
  };

  const handleFlipCard = (index: number) => {
    if (memoryLocked) return;
    const target = cards[index];
    if (!target || target.flipped || target.matched) return;

    playTone(520, 60);
    const nextCards = cards.map((c, i) => (i === index ? { ...c, flipped: true } : c));
    const nextFlipped = [...flippedIndices, index];
    setCards(nextCards);
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setMemoryMoves((m) => m + 1);
      setMemoryLocked(true);
      const [firstIdx, secondIdx] = nextFlipped;
      const firstCard = nextCards[firstIdx];
      const secondCard = nextCards[secondIdx];

      if (firstCard.pairId === secondCard.pairId) {
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) =>
              i === firstIdx || i === secondIdx ? { ...c, matched: true, flipped: true } : c
            )
          );
          setFlippedIndices([]);
          setMemoryLocked(false);
          playTone(784, 110, 'triangle');
        }, 220);
      } else {
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) =>
              i === firstIdx || i === secondIdx ? { ...c, flipped: false } : c
            )
          );
          setFlippedIndices([]);
          setMemoryLocked(false);
          playTone(280, 90);
        }, 680);
      }
    }
  };

  // --- GAME 2: BISTRO TIC-TAC-TOE ---
  const [tttBoard, setTttBoard] = useState<Array<'X' | 'O' | null>>(Array(9).fill(null));
  const [tttTurn, setTttTurn] = useState<'X' | 'O'>('X');
  const [tttSmart, setTttSmart] = useState(true);
  const [tttScores, setTttScores] = useState({ you: 0, draws: 0, bot: 0 });
  const tttResult = useMemo(() => checkWinner(tttBoard), [tttBoard]);

  useEffect(() => {
    if (tttResult.winner !== null || tttTurn !== 'O') return;
    const timer = window.setTimeout(() => {
      const move = pickBotMove(tttBoard, tttSmart);
      if (move === -1) return;
      const next = [...tttBoard];
      next[move] = 'O';
      setTttBoard(next);
      playTone(392, 80);
      const res = checkWinner(next);
      if (res.winner === 'O') {
        setTttScores((s) => ({ ...s, bot: s.bot + 1 }));
        playTone(240, 150);
      } else if (res.winner === 'DRAW') {
        setTttScores((s) => ({ ...s, draws: s.draws + 1 }));
      } else {
        setTttTurn('X');
      }
    }, 520);
    return () => window.clearTimeout(timer);
  }, [tttTurn, tttBoard, tttResult.winner, tttSmart, playTone]);

  const handleTttCell = (idx: number) => {
    if (tttTurn !== 'X' || tttResult.winner !== null || tttBoard[idx] !== null) return;
    const next = [...tttBoard];
    next[idx] = 'X';
    setTttBoard(next);
    playTone(587, 70);
    const res = checkWinner(next);
    if (res.winner === 'X') {
      setTttScores((s) => ({ ...s, you: s.you + 1 }));
      playTone(880, 150, 'triangle');
    } else if (res.winner === 'DRAW') {
      setTttScores((s) => ({ ...s, draws: s.draws + 1 }));
    } else {
      setTttTurn('O');
    }
  };

  const resetTtt = () => {
    setTttBoard(Array(9).fill(null));
    setTttTurn('X');
    playTone(440, 60);
  };

  // --- GAME 3: HEARTH WORD PUZZLE ---
  const [wordIdx, setWordIdx] = useState(0);
  const [wordGuess, setWordGuess] = useState('');
  const [wordHintTier, setWordHintTier] = useState(0);
  const [wordFeedback, setWordFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [wordStats, setWordStats] = useState({ solved: 0, streak: 0 });

  const currentPuzzle = WORD_PUZZLES[wordIdx % WORD_PUZZLES.length];
  const expectedAnswer = language === 'am' ? currentPuzzle.answerAm : currentPuzzle.answerEn;
  const scrambledDisplay = useMemo(() => scrambleWord(expectedAnswer), [expectedAnswer]);

  const handleCheckWord = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = wordGuess.trim().toUpperCase();
    if (!cleaned) return;
    if (cleaned === expectedAnswer.toUpperCase()) {
      setWordFeedback('correct');
      setWordStats((s) => ({ solved: s.solved + 1, streak: s.streak + 1 }));
      playTone(740, 130, 'triangle');
    } else {
      setWordFeedback('wrong');
      setWordStats((s) => ({ ...s, streak: 0 }));
      playTone(260, 100);
    }
  };

  const handleNextWord = () => {
    setWordIdx((i) => (i + 1) % WORD_PUZZLES.length);
    setWordGuess('');
    setWordHintTier(0);
    setWordFeedback('idle');
  };

  return (
    <section id="games" className="max-w-[1280px] mx-auto px-6 py-14 border-t border-stone-200">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div>
          <p className="text-xs font-medium text-stone-500 mb-2">{t.secGamesKicker}</p>
          <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#141413] text-balance">
            {t.secGamesTitle}
          </h2>
          <p className="text-sm text-stone-600 max-w-xl mt-2">{t.secGamesDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-200/70 rounded-lg">
            {(
              [
                { id: 'memory' as GameMode, label: t.gameTabMemory },
                { id: 'tictactoe' as GameMode, label: t.gameTabTtt },
                { id: 'word' as GameMode, label: t.gameTabWord },
              ]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveGame(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeGame === tab.id
                    ? 'bg-white text-[#141413] shadow-sm'
                    : 'text-stone-600 hover:text-[#141413]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-stone-300 text-xs font-medium text-[#141413] rounded-lg hover:bg-stone-50 cursor-pointer whitespace-nowrap"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-stone-400" />}
            {soundEnabled ? t.soundOn : t.soundMuted}
          </button>
        </div>
      </div>

      {/* Game 1: Chef Memory Match */}
      {activeGame === 'memory' && (
        <div className="bg-[#0F5132] text-white border border-stone-800 rounded-xl p-6 lg:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-white/15">
            <div className="flex flex-wrap items-center gap-6 text-xs">
              <div>
                <span className="text-emerald-200">{t.gamePairs}: </span>
                <span className="font-mono-tabular font-semibold">
                  {matchedPairsCount}/{MEMORY_PAIRS.length}
                </span>
              </div>
              <div>
                <span className="text-emerald-200">{t.gameMoves}: </span>
                <span className="font-mono-tabular font-semibold">{memoryMoves}</span>
              </div>
              {bestMoves !== null && (
                <div>
                  <span className="text-emerald-200">{t.gameBest}: </span>
                  <span className="font-mono-tabular font-semibold">{bestMoves}</span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={restartMemory}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white text-[#141413] text-xs font-medium rounded-lg hover:bg-stone-100 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.gameRestart}
            </button>
          </div>

          {memoryComplete && (
            <div className="mb-6 p-4 bg-white/10 border border-white/20 rounded-xl flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Award className="w-5 h-5 text-amber-300 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-white">{t.gameVictoryMemory}</p>
                  <p className="text-xs text-emerald-100">{t.gameMemoryPromo}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={restartMemory}
                className="px-4 py-2 bg-[#B45309] text-white text-xs font-medium rounded-lg hover:bg-[#92400E] cursor-pointer"
              >
                {t.gameRestart}
              </button>
            </div>
          )}

          <div className="grid grid-cols-4 gap-3 max-w-2xl mx-auto">
            {cards.map((card, idx) => {
              const revealed = card.flipped || card.matched;
              return (
                <button
                  key={card.uid}
                  type="button"
                  onClick={() => handleFlipCard(idx)}
                  disabled={revealed || memoryLocked}
                  className={`aspect-square rounded-xl border transition-transform duration-150 flex flex-col items-center justify-center p-2 cursor-pointer select-none ${
                    card.matched
                      ? 'bg-emerald-50 border-emerald-300 text-[#141413]'
                      : revealed
                        ? 'bg-white border-white text-[#141413] shadow-sm'
                        : 'bg-[#145E3B] border-white/20 text-emerald-100 hover:bg-[#186D45] active:scale-95'
                  }`}
                >
                  {revealed ? (
                    <>
                      <span className="text-2xl sm:text-3xl mb-1" aria-hidden="true">
                        {card.symbol}
                      </span>
                      <span className="text-[11px] font-semibold text-center leading-tight">
                        {language === 'am' ? card.labelAm : card.labelEn}
                      </span>
                    </>
                  ) : (
                    <span className="font-display text-xl font-semibold text-white/75">V</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Game 2: Bistro Tic-Tac-Toe */}
      {activeGame === 'tictactoe' && (
        <div className="bg-white border border-stone-200 rounded-xl p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-5">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-lg">
                <p className="text-[11px] text-stone-500">{t.tttYou}</p>
                <p className="font-mono-tabular text-xl font-semibold text-[#141413]">{tttScores.you}</p>
              </div>
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-lg">
                <p className="text-[11px] text-stone-500">{t.tttDraws}</p>
                <p className="font-mono-tabular text-xl font-semibold text-stone-600">{tttScores.draws}</p>
              </div>
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-lg">
                <p className="text-[11px] text-stone-500">{t.tttBot}</p>
                <p className="font-mono-tabular text-xl font-semibold text-[#B45309]">{tttScores.bot}</p>
              </div>
            </div>

            <div className="p-4 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium text-[#141413]">
              {tttResult.winner === 'X'
                ? t.tttYouWon
                : tttResult.winner === 'O'
                  ? t.tttBotWon
                  : tttResult.winner === 'DRAW'
                    ? t.tttDrawMsg
                    : tttTurn === 'O'
                      ? t.tttThinking
                      : t.tttYourTurn}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1 p-1 bg-stone-100 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setTttSmart(false)}
                  className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                    !tttSmart ? 'bg-white text-[#141413] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  {t.tttDifficultyEasy}
                </button>
                <button
                  type="button"
                  onClick={() => setTttSmart(true)}
                  className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                    tttSmart ? 'bg-white text-[#141413] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  {t.tttDifficultySmart}
                </button>
              </div>

              <button
                type="button"
                onClick={resetTtt}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-stone-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.gameRestart}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 flex justify-center">
            <div className="grid grid-cols-3 gap-3 w-full max-w-[330px]">
              {tttBoard.map((cell, idx) => {
                const isWinning = tttResult.line.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={cell !== null || tttResult.winner !== null || tttTurn !== 'X'}
                    onClick={() => handleTttCell(idx)}
                    className={`aspect-square rounded-xl border text-3xl font-display font-semibold flex items-center justify-center transition-colors cursor-pointer ${
                      isWinning
                        ? 'bg-amber-50 border-[#B45309] text-[#B45309]'
                        : cell === 'X'
                          ? 'bg-stone-900 border-stone-900 text-white'
                          : cell === 'O'
                            ? 'bg-stone-100 border-stone-300 text-[#B45309]'
                            : 'bg-stone-50 border-stone-200 hover:border-[#141413]'
                    }`}
                  >
                    {cell || ''}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Game 3: Hearth Word Puzzle */}
      {activeGame === 'word' && (
        <div className="bg-white border border-stone-200 rounded-xl p-6 lg:p-8 max-w-3xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-stone-200">
            <div className="flex items-center gap-6 text-xs">
              <div>
                <span className="text-stone-500">{t.wordScore}: </span>
                <span className="font-mono-tabular font-semibold text-[#141413]">{wordStats.solved}</span>
              </div>
              <div>
                <span className="text-stone-500">{t.wordStreak}: </span>
                <span className="font-mono-tabular font-semibold text-[#B45309]">{wordStats.streak}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWordHintTier((h) => Math.min(2, h + 1))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-stone-300 text-xs font-medium rounded-lg hover:bg-stone-50 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                {t.wordHintBtn}
              </button>
              <button
                type="button"
                onClick={handleNextWord}
                className="px-3 py-1.5 bg-stone-100 text-xs font-medium text-[#141413] rounded-lg hover:bg-stone-200 cursor-pointer"
              >
                {t.wordSkipBtn}
              </button>
            </div>
          </div>

          <div className="space-y-3 text-center">
            <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold tracking-[0.2em] text-[#141413]">
              {scrambledDisplay}
            </p>
            <p className="text-sm text-stone-600 max-w-xl mx-auto">
              {language === 'am' ? currentPuzzle.clueAm : currentPuzzle.clueEn}
            </p>
            {wordHintTier >= 1 && (
              <p className="text-xs text-stone-500">
                {t.wordCategoryHint}: {language === 'am' ? currentPuzzle.categoryAm : currentPuzzle.categoryEn}
                {wordHintTier >= 2 && (
                  <>
                    {' '}· {t.wordLetterHint}: <strong className="text-[#141413]">{Array.from(expectedAnswer)[0]}</strong>
                  </>
                )}
              </p>
            )}
          </div>

          <form onSubmit={handleCheckWord} className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
            <input
              type="text"
              value={wordGuess}
              onChange={(e) => {
                setWordGuess(e.target.value);
                if (wordFeedback !== 'idle') setWordFeedback('idle');
              }}
              placeholder={t.wordGuessPlaceholder}
              className="flex-1 px-4 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
            />
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#B45309] text-white text-sm font-medium rounded-lg hover:bg-[#92400E] cursor-pointer whitespace-nowrap"
            >
              {t.wordCheckBtn}
            </button>
          </form>

          {wordFeedback === 'correct' && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 flex items-center justify-between max-w-md mx-auto">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                {t.wordSolvedMsg}
              </span>
              <button
                type="button"
                onClick={handleNextWord}
                className="underline font-semibold cursor-pointer"
              >
                {t.wordSkipBtn}
              </button>
            </div>
          )}
          {wordFeedback === 'wrong' && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs font-medium text-amber-800 text-center max-w-md mx-auto">
              {t.wordTryAgainMsg}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
