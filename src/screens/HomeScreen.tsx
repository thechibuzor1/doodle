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
  },
  {
    id: 'telephone' as const,
    title: 'Telephone',
    tagline: 'Draw. Guess. Pass. Repeat. Laugh.',
    status: 'soon' as const,
  },
  {
    id: 'corpse' as const,
    title: 'Exquisite Corpse',
    tagline: 'Head, torso, legs. Three artists, one monster.',
    status: 'soon' as const,
  },
  {
    id: 'relay' as const,
    title: 'Relay',
    tagline: 'One stroke at a time. Together.',
    status: 'soon' as const,
  },
];

export default function HomeScreen({ onSelect }: Props) {
  const theme = useTheme();
  const dark = theme === 'dark';

  return (
    <div
      className={`flex min-h-screen flex-col items-center px-6 py-16 ${
        dark ? 'bg-neutral-950 text-neutral-100' : 'bg-stone-50 text-stone-900'
      }`}
    >
      <div className="mb-16 text-center">
        <h1 className="text-6xl font-black tracking-tight">Doodle</h1>
        <p className={`mt-3 text-sm ${dark ? 'text-neutral-400' : 'text-stone-500'}`}>
          Drawing games for game night
        </p>
      </div>

      <div className="grid w-full max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2">
        {GAMES.map((g) => {
          const isReady = g.status === 'ready';
          return (
            <button
              key={g.id}
              onClick={() => isReady && onSelect(g.id)}
              disabled={!isReady}
              className={`group flex flex-col items-start rounded-2xl border p-6 text-left transition-all ${
                isReady
                  ? dark
                    ? 'border-neutral-800 bg-neutral-900 hover:border-neutral-600 hover:bg-neutral-800'
                    : 'border-stone-200 bg-white hover:border-stone-400 hover:bg-stone-100'
                  : dark
                  ? 'cursor-not-allowed border-neutral-900 bg-neutral-950 opacity-50'
                  : 'cursor-not-allowed border-stone-100 bg-stone-50 opacity-50'
              }`}
            >
              <div className="mb-3 flex w-full items-center justify-between">
                <span className="text-lg font-bold">{g.title}</span>
                {!isReady && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                      dark ? 'bg-neutral-800 text-neutral-400' : 'bg-stone-100 text-stone-500'
                    }`}
                  >
                    Soon
                  </span>
                )}
              </div>
              <p className={`text-sm ${dark ? 'text-neutral-400' : 'text-stone-500'}`}>
                {g.tagline}
              </p>
            </button>
          );
        })}
      </div>

      <p className={`mt-16 text-xs ${dark ? 'text-neutral-600' : 'text-stone-400'}`}>
        v0.1 — Pictionary ready, more games coming
      </p>
    </div>
  );
}