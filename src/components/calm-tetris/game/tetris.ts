export const COLS = 10;
export const ROWS = 20;

export type PieceKey = "I" | "O" | "T" | "S" | "Z" | "J" | "L";
export type Cell = PieceKey | null;
export type Board = Cell[][];

export interface Piece {
  key: PieceKey;
  m: number[][];
  x: number;
  y: number;
}

const SHAPES: Record<PieceKey, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

/** 柔和的马卡龙色，低饱和、不刺眼 */
export const COLORS: Record<PieceKey, { fill: string; edge: string; glow: string }> = {
  I: { fill: "#A6D9DC", edge: "#8CC6CA", glow: "rgba(166,217,220,0.55)" },
  O: { fill: "#F5D9A8", edge: "#E8C68C", glow: "rgba(245,217,168,0.55)" },
  T: { fill: "#D7C4EA", edge: "#C3ADDC", glow: "rgba(215,196,234,0.55)" },
  S: { fill: "#BFDFC4", edge: "#A6CDAC", glow: "rgba(191,223,196,0.55)" },
  Z: { fill: "#F3C3C0", edge: "#E3ABA8", glow: "rgba(243,195,192,0.55)" },
  J: { fill: "#B9CDEB", edge: "#9FB8DC", glow: "rgba(185,205,235,0.55)" },
  L: { fill: "#F1D2B6", edge: "#E0BC9B", glow: "rgba(241,210,182,0.55)" },
};

export const PIECE_KEYS: PieceKey[] = ["I", "O", "T", "S", "Z", "J", "L"];

export function emptyBoard(): Board {
  return Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(null));
}

export function createPiece(key: PieceKey): Piece {
  const m = SHAPES[key].map((row) => [...row]);
  const x = key === "O" ? 4 : 3;
  const y = key === "I" ? -1 : 0;
  return { key, m, x, y };
}

export function shuffledBag(): PieceKey[] {
  const bag = [...PIECE_KEYS];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function collides(board: Board, m: number[][], x: number, y: number): boolean {
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const nx = x + c;
      const ny = y + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

export function rotateMatrix(m: number[][], dir: 1 | -1): number[][] {
  const n = m.length;
  const out = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      out[r][c] = dir === 1 ? m[n - 1 - c][r] : m[c][n - 1 - r];
    }
  }
  return out;
}

const KICKS = [0, -1, 1, -2, 2];

export function tryRotate(board: Board, piece: Piece, dir: 1 | -1): Piece {
  if (piece.key === "O") return piece;
  const m = rotateMatrix(piece.m, dir);
  for (const dx of KICKS) {
    for (const dy of [0, -1]) {
      if (!collides(board, m, piece.x + dx, piece.y + dy)) {
        return { ...piece, m, x: piece.x + dx, y: piece.y + dy };
      }
    }
  }
  return piece;
}

export function mergePiece(board: Board, piece: Piece): Board {
  const next = board.map((row) => [...row]);
  for (let r = 0; r < piece.m.length; r++) {
    for (let c = 0; c < piece.m[r].length; c++) {
      if (!piece.m[r][c]) continue;
      const ny = piece.y + r;
      const nx = piece.x + c;
      if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) next[ny][nx] = piece.key;
    }
  }
  return next;
}

export function fullRows(board: Board): number[] {
  const rows: number[] = [];
  for (let r = 0; r < ROWS; r++) {
    if (board[r].every((cell) => cell !== null)) rows.push(r);
  }
  return rows;
}

export function removeRows(board: Board, rows: number[]): Board {
  const set = new Set(rows);
  const kept = board.filter((_, r) => !set.has(r));
  const fresh = Array.from({ length: rows.length }, () => Array<Cell>(COLS).fill(null));
  return [...fresh, ...kept];
}

export function ghostY(board: Board, piece: Piece): number {
  let y = piece.y;
  while (!collides(board, piece.m, piece.x, y + 1)) y++;
  return y;
}

/** 从矩阵中裁掉空行空列，用于预览 */
export function trimMatrix(m: number[][]): number[][] {
  let top = m.length;
  let bottom = -1;
  let left = m[0].length;
  let right = -1;
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[r].length; c++) {
      if (m[r][c]) {
        top = Math.min(top, r);
        bottom = Math.max(bottom, r);
        left = Math.min(left, c);
        right = Math.max(right, c);
      }
    }
  }
  if (bottom < 0) return [[0]];
  const out: number[][] = [];
  for (let r = top; r <= bottom; r++) out.push(m[r].slice(left, right + 1));
  return out;
}
