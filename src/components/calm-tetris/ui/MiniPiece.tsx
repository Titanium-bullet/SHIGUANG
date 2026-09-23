import { COLORS, PieceKey, createPiece, trimMatrix } from "../game/tetris";

export default function MiniPiece({
  pieceKey,
  cell = 12,
  faded = false,
}: {
  pieceKey: PieceKey | null;
  cell?: number;
  faded?: boolean;
}) {
  if (!pieceKey) {
    return <div className="h-[26px] w-[38px] rounded-lg border border-dashed border-white/16" />;
  }
  const m = trimMatrix(createPiece(pieceKey).m);
  const color = COLORS[pieceKey];
  return (
    <div
      className="grid transition-opacity duration-300"
      style={{
        gridTemplateColumns: `repeat(${m[0].length}, ${cell}px)`,
        gridAutoRows: `${cell}px`,
        gap: 2,
        opacity: faded ? 0.35 : 1,
      }}
    >
      {m.flatMap((row, r) =>
        row.map((v, c) => (
          <div
            key={`${r}-${c}`}
            style={{
              borderRadius: "30%",
              background: v ? `linear-gradient(160deg, ${color.fill} 12%, ${color.edge} 100%)` : "transparent",
              boxShadow: v ? `inset 0 1px 2px rgba(255,255,255,0.6), 0 2px 6px -3px ${color.glow}` : "none",
            }}
          />
        )),
      )}
    </div>
  );
}
