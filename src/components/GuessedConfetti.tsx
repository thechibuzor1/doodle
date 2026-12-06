import type { CSSProperties } from 'react';

const CONFETTI_COLORS = ['#fbbf24', '#34d399', '#38bdf8', '#fb7185', '#c084fc'];

const CONFETTI_PIECES = Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * 360;
  const distance = 90 + (i % 4) * 38;
  const tx = Math.cos((angle * Math.PI) / 180) * distance;
  const ty = Math.sin((angle * Math.PI) / 180) * distance - 30;

  return {
    id: i,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    tx: `${Math.round(tx)}px`,
    ty: `${Math.round(ty)}px`,
    rot: `${(i * 47) % 360}deg`,
    delay: `${(i % 6) * 20}ms`,
  };
});

export default function GuessedConfetti() {
  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center overflow-hidden">
      <style>{`
        @keyframes confettiBurst {
          0% {
            opacity: 1;
            transform: translate(0px, 0px) rotate(0deg) scale(0.5);
          }
          70% {
            opacity: 1;
          }
          100% {
            opacity: 0;
            transform: translate(var(--tx), var(--ty)) rotate(var(--rot)) scale(1.1);
          }
        }
        .confetti-piece {
          position: absolute;
          width: 12px;
          height: 12px;
          border: 2px solid #1c1917;
          border-radius: 3px;
          animation: confettiBurst 850ms cubic-bezier(0.16, 1, 0.3, 1) var(--delay) forwards;
        }
      `}</style>
      {CONFETTI_PIECES.map((piece) => (
        <span
          key={piece.id}
          className="confetti-piece"
          style={
            {
              backgroundColor: piece.color,
              '--tx': piece.tx,
              '--ty': piece.ty,
              '--rot': piece.rot,
              '--delay': piece.delay,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}