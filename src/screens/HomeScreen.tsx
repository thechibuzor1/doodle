import { useTheme } from '../lib/themeContext';

type Props = {
  onSelect: (game: 'pictionary') => void;
};

const GAMES = [
  {
    id: 'pictionary' as const,
    title: 'Pictionary',
    tagline: 'One draws. Everyone guesses.',
    status: 'ready' as const,
    players: '2–8 players',
    accentLight: 'bg-amber-300',
    accentDark: 'bg-amber-400',
    tagColor: 'bg-emerald-400 text-stone-950',
    tilt: '-rotate-1 hover:rotate-0',
    doodle: (
      <svg viewBox="0 0 64 64" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {/* Pencil + squiggle */}
        <path d="M12 50c8-6 14 4 22-2s10-10 18-6" strokeDasharray="3 3" />
        <path d="M38 12l10 10-22 22-12 2 2-12L38 12z" className="fill-amber-300/60" />
        <path d="M34 16l10 10" />
      </svg>
    ),
  },
  {
    id: 'telephone' as const,
    title: 'Telephone',
    tagline: 'Draw. Guess. Pass. Repeat. Laugh.',
    status: 'soon' as const,
    players: '4+ players',
    accentLight: 'bg-sky-300',
    accentDark: 'bg-sky-400',
    tagColor: 'bg-sky-300 text-stone-950',
    tilt: 'rotate-1',
    doodle: (
      <svg viewBox="0 0 64 64" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {/* Speech bubble + arrow loop */}
        <path d="M14 18h26a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H26l-8 7v-7h-4a6 6 0 0 1-6-6V24a6 6 0 0 1 6-6z" className="fill-sky-300/50" />
        <path d="M20 28h14M20 34h9" />
      </svg>
    ),
  },
  {
    id: 'corpse' as const,
    title: 'Exquisite Corpse',
    tagline: 'Head, torso, legs. Three artists, one monster.',
    status: 'soon' as const,
    players: '3 players',
    accentLight: 'bg-fuchsia-300',
    accentDark: 'bg-fuchsia-400',
    tagColor: 'bg-fuchsia-300 text-stone-950',
    tilt: 'rotate-1',
    doodle: (
      <svg viewBox="0 0 64 64" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {/* Googly monster head split in thirds */}
        <rect x="18" y="10" width="28" height="44" rx="8" className="fill-fuchsia-300/50" />
        <line x1="14" y1="25" x2="50" y2="25" strokeDasharray="4 3" />
        <line x1="14" y1="39" x2="50" y2="39" strokeDasharray="4 3" />
        <circle cx="26" cy="18" r="2.5" fill="currentColor" />
        <circle cx="38" cy="17" r="3.5" fill="currentColor" />
        <path d="M25 32h14" />
      </svg>
    ),
  },
  {
    id: 'relay' as const,
    title: 'Relay',
    tagline: 'One stroke at a time. Together.',
    status: 'soon' as const,
    players: '2–6 players',
    accentLight: 'bg-rose-300',
    accentDark: 'bg-rose-400',
    tagColor: 'bg-rose-300 text-stone-950',
    tilt: '-rotate-1',
    doodle: (
      <svg viewBox="0 0 64 64" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {/* Baton / dashed path */}
        <path d="M12 46C18 22 30 44 38 22s12-4 14-8" />
        <circle cx="12" cy="46" r="4" className="fill-rose-400" />
        <circle cx="38" cy="22" r="4" className="fill-amber-300" />
        <circle cx="52" cy="14" r="4" className="fill-emerald-400" />
      </svg>
    ),
  },
];

const TITLE_LETTERS = [
  { char: 'D', bg: 'bg-amber-300', rot: '-rotate-6', delay: '0ms' },
  { char: 'o', bg: 'bg-rose-300', rot: 'rotate-3', delay: '60ms' },
  { char: 'o', bg: 'bg-sky-300', rot: '-rotate-3', delay: '120ms' },
  { char: 'd', bg: 'bg-emerald-300', rot: 'rotate-6', delay: '180ms' },
  { char: 'l', bg: 'bg-violet-300', rot: '-rotate-2', delay: '240ms' },
  { char: 'e', bg: 'bg-orange-300', rot: 'rotate-4', delay: '300ms' },
];

export default function HomeScreen({ onSelect }: Props) {
  const theme = useTheme();
  const dark = theme === 'dark';

  const inkBorder = dark ? 'border-neutral-700' : 'border-stone-900';
  const hardShadow = dark
    ? 'shadow-[5px_5px_0px_#000000]'
    : 'shadow-[5px_5px_0px_#1c1917]';
  const hardShadowHover = dark
    ? 'hover:shadow-[8px_8px_0px_#000000]'
    : 'hover:shadow-[8px_8px_0px_#1c1917]';

  return (
    <div
      className={`relative flex min-h-screen flex-col items-center justify-between overflow-hidden px-6 py-12 selection:bg-amber-300 selection:text-stone-950 ${
        dark ? 'bg-neutral-950 text-neutral-100' : 'bg-[#FFFDF7] text-stone-900'
      }`}
      style={{
        backgroundImage: dark
          ? 'radial-gradient(#262626 1.25px, transparent 1.25px)'
          : 'radial-gradient(#d6d3d1 1.35px, transparent 1.35px)',
        backgroundSize: '22px 22px',
      }}
    >
      <style>{`
        @keyframes bob {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes popIn {
          0% { opacity: 0; transform: translateY(16px) scale(0.95); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes wiggle {
          0%, 100% { transform: rotate(-2deg); }
          50% { transform: rotate(2deg); }
        }
        .animate-bob {
          animation: bob 2.6s ease-in-out infinite;
        }
        .animate-pop {
          animation: popIn 0.45s cubic-bezier(0.22, 1.35, 0.36, 1) both;
        }
        .group:hover .group-hover-wiggle {
          animation: wiggle 0.4s ease-in-out infinite;
        }
      `}</style>

      {/* Decorative floating corner scribbles */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className="pointer-events-none absolute -left-6 -top-6 h-36 w-36 text-amber-400/35"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      >
        <path d="M20 90 C 30 20, 90 30, 100 100" />
        <path d="M10 60 C 40 10, 80 10, 110 60" strokeDasharray="6 8" />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className="pointer-events-none absolute -bottom-6 -right-6 h-40 w-40 text-sky-400/30"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      >
        <polygon points="60,12 73,44 108,44 80,65 90,98 60,78 30,98 40,65 12,44 47,44" />
      </svg>

      {/* ---- HEADER / LOGO ---- */}
      <header className="relative z-10 mt-2 flex flex-col items-center text-center">
        <div
          className={`mb-4 inline-flex items-center gap-2 rounded-full border-2 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider ${inkBorder} ${
            dark ? 'bg-neutral-900 text-amber-300' : 'bg-amber-200 text-stone-900'
          }`}
        >
          <span className="inline-block h-2 w-2 animate-ping rounded-full bg-emerald-500" />
          Game Night Edition
        </div>

        {/* Letter-tile title */}
        <div className="flex items-center justify-center gap-1.5 sm:gap-2.5" aria-label="Doodle">
          {TITLE_LETTERS.map((item, idx) => (
            <span
              key={idx}
              style={{ animationDelay: item.delay }}
              className={`animate-bob inline-flex h-14 w-12 items-center justify-center rounded-2xl border-2 text-4xl font-black text-stone-950 select-none sm:h-20 sm:w-16 sm:text-6xl ${inkBorder} ${item.bg} ${item.rot} ${hardShadow}`}
            >
              {item.char}
            </span>
          ))}
        </div>

        {/* Hand-drawn underline swoosh */}
        <svg
          viewBox="0 0 260 18"
          className="mt-3 h-4 w-56 text-rose-400"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        >
          <path d="M6 12 Q 130 2, 254 11" />
        </svg>

        <p
          className={`mt-2 max-w-md text-base font-semibold ${
            dark ? 'text-neutral-300' : 'text-stone-600'
          }`}
        >
          Grab a pen, make terrible art, blame the mouse.
        </p>
      </header>

      {/* ---- GAME CARTRIDGE GRID ---- */}
      <main className="relative z-10 my-10 grid w-full max-w-4xl grid-cols-1 gap-6 sm:grid-cols-2">
        {GAMES.map((g, index) => {
          const isReady = g.status === 'ready';
          return (
            <button
              key={g.id}
              onClick={() => isReady && onSelect(g.id)}
              disabled={!isReady}
              style={{ animationDelay: `${index * 80}ms` }}
              className={`animate-pop group relative flex flex-col justify-between rounded-3xl border-2 p-6 text-left transition-all duration-200 ${inkBorder} ${g.tilt} ${
                isReady
                  ? `${
                      dark ? 'bg-neutral-900' : 'bg-white'
                    } cursor-pointer ${hardShadow} ${hardShadowHover} hover:-translate-y-1 active:translate-x-1 active:translate-y-1 active:shadow-none`
                  : `${
                      dark ? 'bg-neutral-900/60' : 'bg-stone-100/80'
                    } cursor-not-allowed opacity-75 shadow-[3px_3px_0px_rgba(0,0,0,0.25)]`
              }`}
            >
              {/* Top color strip */}
              <div
                className={`mb-5 flex items-center justify-between rounded-2xl border-2 p-3 ${inkBorder} ${
                  dark ? g.accentDark : g.accentLight
                } text-stone-950`}
              >
                <div className="group-hover-wiggle">{g.doodle}</div>

                <div className="flex flex-col items-end gap-1.5">
                  {isReady ? (
                    <span
                      className={`rounded-full border-2 border-stone-950 px-3 py-0.5 text-xs font-black uppercase tracking-wider ${g.tagColor}`}
                    >
                      ● Playable
                    </span>
                  ) : (
                    <span className="rounded-full border-2 border-stone-950/60 bg-white/80 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-stone-800">
                      Locked
                    </span>
                  )}
                  <span className="text-xs font-bold text-stone-900/80">
                    {g.players}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-black tracking-tight">{g.title}</h2>
                  {isReady && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-xl border-2 px-3 py-1 text-xs font-black uppercase transition-transform group-hover:translate-x-1 ${inkBorder} ${
                        dark
                          ? 'bg-amber-400 text-stone-950'
                          : 'bg-stone-900 text-amber-300'
                      }`}
                    >
                      Play →
                    </span>
                  )}
                </div>
                <p
                  className={`mt-1.5 text-sm font-medium ${
                    dark ? 'text-neutral-300' : 'text-stone-600'
                  }`}
                >
                  {g.tagline}
                </p>
              </div>
            </button>
          );
        })}
      </main>

      {/* ---- FOOTER ---- */}
      <footer
        className={`relative z-10 inline-flex items-center gap-2 rounded-full border-2 px-4 py-1.5 text-xs font-bold ${inkBorder} ${
          dark ? 'bg-neutral-900 text-neutral-300' : 'bg-white text-stone-700'
        }`}
      >
        <span>🎨</span>
        <span>v0.1 — Pictionary is live! More party modes cooking.</span>
      </footer>
    </div>
  );
}