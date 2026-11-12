import { memo } from "react";
import { COLORS, COLS, Cell, Piece, PieceKey, ROWS, type Board as BoardType } from "../game/tetris";

interface DisplayCell {
  key: PieceKey | null;
  kind: "empty" | "fixed" | "active" | "ghost";
}

interface Props {
  board: BoardType;
  current: Piece | null;
  ghost: Piece | null;
  clearing: number[];
  dim?: boolean;
}

function buildGrid(board: BoardType, current: Piece | null, ghost: Piece | null): DisplayCell[][] {
  const grid: DisplayCell[][] = board.map((row) =>
    row.map((c: Cell) => ({ key: c, kind: c ? ("fixed" as const) : ("empty" as const) })),
  );

  const paint = (piece: Piece | null, kind: "active" | "ghost") => {
    if (!piece) return;
    for (let r = 0; r < piece.m.length; r++) {
      for (let c = 0; c < piece.m[r].length; c++) {
        if (!piece.m[r][c]) continue;
        const y = piece.y + r;
        const x = piece.x + c;
        if (y < 0 || y >= ROWS || x < 0 || x >= COLS) continue;
        if (kind === "ghost" && grid[y][x].kind !== "empty") continue;
        grid[y][x] = { key: piece.key, kind };
      }
    }
  };

  paint(ghost, "ghost");
  paint(current, "active");
  return grid;
}

// 按行 memo（值比较）：键盘自动重复 70ms 一次时，只有方块扫过/消除闪烁
// 的行会重渲染，其余行跳过整段 vdom/DOM 工作
const Row = memo(
  function Row({ row, y, isClearing }: { row: DisplayCell[]; y: number; isClearing: boolean }) {
    return (
      <>
        {row.map((cell, x) => {
          if (cell.kind === "empty" || !cell.key) {
            return <div key={`${y}-${x}`} className="cell cell-empty" />;
          }
          const color = COLORS[cell.key];
          if (cell.kind === "ghost") {
            return (
              <div
                key={`${y}-${x}`}
                className="cell"
                style={{
                  background: "transparent",
                  boxShadow: `inset 0 0 0 2px ${color.glow}`,
                }}
              />
            );
          }
          return (
            <div
              key={`${y}-${x}`}
              className={`cell ${isClearing ? "cell-clearing" : cell.kind === "fixed" ? "cell-filled" : ""}`}
              style={{
                background: `linear-gradient(160deg, ${color.fill} 12%, ${color.edge} 100%)`,
                boxShadow: `inset 0 2px 3px rgba(255,255,255,0.65), inset 0 -2px 4px rgba(0,0,0,0.05), 0 3px 8px -3px ${color.glow}`,
              }}
            />
          );
        })}
      </>
    );
  },
  (a, b) =>
    a.isClearing === b.isClearing &&
    a.row.length === b.row.length &&
    a.row.every((c, i) => {
      const d = b.row[i];
      return c.key === d.key && c.kind === d.kind;
    }),
);

export default function Board({ board, current, ghost, clearing, dim }: Props) {
  const grid = buildGrid(board, current, ghost);
  const clearingSet = new Set(clearing);

  return (
    <div
      className="relative rounded-[26px] bg-[#16201d]/76 p-[10px] shadow-[0_22px 70px_-32px_rgba(0,0,0,0.9)] ring-1 ring-white/10 backdrop-blur-md transition-all duration-500"
      style={{ opacity: dim ? 0.45 : 1, filter: dim ? "blur(2px)" : "none" }}
    >
      <div
        className="relative grid"
        style={{
          // @ts-expect-error css var
          "--gap": "3px",
          gridTemplateColumns: `repeat(${COLS}, var(--cell))`,
          gridAutoRows: "var(--cell)",
          gap: "var(--gap)",
        }}
      >
        {grid.map((row, y) => (
          <Row key={y} row={row} y={y} isClearing={clearingSet.has(y)} />
        ))}

        {clearing.map((r) => (
          <div
            key={`flash-${r}`}
            className="row-flash pointer-events-none absolute left-0 right-0 rounded-full bg-[#e9efe7]"
            style={{
              top: `calc(${r} * (var(--cell) + var(--gap)))`,
              height: "var(--cell)",
              boxShadow: "0 0 28px 10px rgba(190,220,205,0.42)",
            }}
          />
        ))}
      </div>
    </div>
  );
}
