import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import {
  Board,
  COLS,
  Piece,
  PieceKey,
  ROWS,
  collides,
  createPiece,
  emptyBoard,
  fullRows,
  ghostY,
  mergePiece,
  removeRows,
  shuffledBag,
  tryRotate,
} from "./tetris";
import { sound } from "./sound";

export type Mode = "calm" | "flow";
export type Status = "idle" | "playing" | "paused" | "clearing" | "rest";

export interface Note {
  id: number;
  text: string;
}

export interface GameState {
  board: Board;
  current: Piece | null;
  queue: PieceKey[];
  hold: PieceKey | null;
  canHold: boolean;
  lines: number;
  pieces: number;
  status: Status;
  clearing: number[];
  mode: Mode;
  note: Note | null;
  lastClear: number;
}

const NOTES_1 = ["很好，就这样", "又轻了一点", "慢慢来，不着急", "刚刚好", "很稳"];
const NOTES_2 = ["顺手了呢", "两行，轻轻落下", "节奏来了", "很舒服"];
const NOTES_3 = ["漂亮的一手", "三行，心也宽了些", "你做得很好"];
const NOTES_4 = ["哇，整片都清空了", "四行！深呼吸一下", "了不起"];
const IDLE_NOTES = ["随时可以停下来", "不用赢，玩就好", "呼吸，然后放下一块"];

function pickNote(cleared: number): string {
  const pool = cleared >= 4 ? NOTES_4 : cleared === 3 ? NOTES_3 : cleared === 2 ? NOTES_2 : NOTES_1;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function randomIdleNote(): string {
  return IDLE_NOTES[Math.floor(Math.random() * IDLE_NOTES.length)];
}

let noteId = 0;

function refill(queue: PieceKey[]): PieceKey[] {
  const next = [...queue];
  while (next.length < 5) next.push(...shuffledBag());
  return next;
}

function spawn(state: GameState, board: Board, extra: Partial<GameState> = {}): GameState {
  const queue = refill(state.queue);
  const key = queue.shift()!;
  const piece = createPiece(key);
  const topOut = collides(board, piece.m, piece.x, piece.y);
  const basePieces = extra.pieces ?? state.pieces;
  return {
    ...state,
    ...extra,
    board,
    queue: refill(queue),
    current: topOut ? null : piece,
    canHold: true,
    pieces: basePieces + 1,
    status: topOut ? "rest" : "playing",
  };
}

function lock(state: GameState): GameState {
  if (!state.current) return state;
  const merged = mergePiece(state.board, state.current);
  const rows = fullRows(merged);
  if (rows.length > 0) {
    sound.clear(rows.length);
    return {
      ...state,
      board: merged,
      current: null,
      clearing: rows,
      status: "clearing",
      lastClear: rows.length,
      note: { id: ++noteId, text: pickNote(rows.length) },
    };
  }
  sound.land();
  return spawn(state, merged);
}

export type Action =
  | { type: "start"; mode?: Mode }
  | { type: "tick" }
  | { type: "move"; dx: number }
  | { type: "rotate"; dir: 1 | -1 }
  | { type: "softDrop" }
  | { type: "hardDrop" }
  | { type: "hold" }
  | { type: "togglePause" }
  | { type: "finishClear" }
  | { type: "breathe" }
  | { type: "setMode"; mode: Mode }
  | { type: "reset" };

export function initialState(mode: Mode = "calm"): GameState {
  return {
    board: emptyBoard(),
    current: null,
    queue: refill([]),
    hold: null,
    canHold: true,
    lines: 0,
    pieces: 0,
    status: "idle",
    clearing: [],
    mode,
    note: null,
    lastClear: 0,
  };
}

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "start": {
      const fresh = initialState(action.mode ?? state.mode);
      return spawn(fresh, fresh.board, { pieces: -1 });
    }
    case "reset":
      return initialState(state.mode);
    case "setMode":
      return { ...state, mode: action.mode };
    case "togglePause":
      if (state.status === "playing") return { ...state, status: "paused" };
      if (state.status === "paused") return { ...state, status: "playing" };
      return state;
    case "tick": {
      if (state.status !== "playing" || !state.current) return state;
      const p = state.current;
      if (!collides(state.board, p.m, p.x, p.y + 1)) {
        return { ...state, current: { ...p, y: p.y + 1 } };
      }
      return lock(state);
    }
    case "move": {
      if (state.status !== "playing" || !state.current) return state;
      const p = state.current;
      if (collides(state.board, p.m, p.x + action.dx, p.y)) return state;
      sound.move();
      return { ...state, current: { ...p, x: p.x + action.dx } };
    }
    case "rotate": {
      if (state.status !== "playing" || !state.current) return state;
      const rotated = tryRotate(state.board, state.current, action.dir);
      if (rotated === state.current) return state;
      sound.rotate();
      return { ...state, current: rotated };
    }
    case "softDrop": {
      if (state.status !== "playing" || !state.current) return state;
      const p = state.current;
      if (!collides(state.board, p.m, p.x, p.y + 1)) {
        return { ...state, current: { ...p, y: p.y + 1 } };
      }
      return lock(state);
    }
    case "hardDrop": {
      if (state.status !== "playing" || !state.current) return state;
      const y = ghostY(state.board, state.current);
      return lock({ ...state, current: { ...state.current, y } });
    }
    case "hold": {
      if (state.status !== "playing" || !state.current || !state.canHold) return state;
      sound.hold();
      const held = state.hold;
      const currentKey = state.current.key;
      if (held) {
        const piece = createPiece(held);
        if (collides(state.board, piece.m, piece.x, piece.y)) return state;
        return { ...state, current: piece, hold: currentKey, canHold: false };
      }
      const queue = refill(state.queue);
      const key = queue.shift()!;
      const piece = createPiece(key);
      if (collides(state.board, piece.m, piece.x, piece.y)) return state;
      return { ...state, current: piece, hold: currentKey, canHold: false, queue: refill(queue) };
    }
    case "finishClear": {
      if (state.status !== "clearing") return state;
      const board = removeRows(state.board, state.clearing);
      return spawn(
        { ...state, lines: state.lines + state.clearing.length, clearing: [] },
        board,
      );
    }
    case "breathe": {
      // 温柔的“继续”：抹去最下方几行，而不是宣告失败
      if (state.status !== "rest") return state;
      const keep = state.board.slice(0, ROWS - 5);
      const board: Board = [
        ...Array.from({ length: 5 }, () => Array(COLS).fill(null)),
        ...keep,
      ] as Board;
      sound.rest();
      return spawn({ ...state, note: { id: ++noteId, text: "腾出一点空间，继续吧" } }, board);
    }
    default:
      return state;
  }
}

function dropInterval(mode: Mode, lines: number): number {
  if (mode === "calm") return 1050;
  return Math.max(420, 900 - Math.floor(lines / 6) * 45);
}

export function useTetris() {
  const [state, dispatch] = useReducer(reducer, undefined, () => initialState("calm"));
  const stateRef = useRef(state);
  stateRef.current = state;

  // 重力
  useEffect(() => {
    if (state.status !== "playing") return;
    const id = window.setInterval(
      () => dispatch({ type: "tick" }),
      dropInterval(state.mode, state.lines),
    );
    return () => window.clearInterval(id);
  }, [state.status, state.mode, state.lines]);

  // 消行动画
  useEffect(() => {
    if (state.status !== "clearing") return;
    const id = window.setTimeout(() => dispatch({ type: "finishClear" }), 460);
    return () => window.clearTimeout(id);
  }, [state.status]);

  // 键盘（带自动重复）
  useEffect(() => {
    const held: Record<string, number | undefined> = {};

    const repeatable = (key: string, run: () => void) => {
      run();
      const delay = window.setTimeout(() => {
        const interval = window.setInterval(run, 70);
        held[key] = interval;
      }, 170);
      held[key] = delay;
    };

    const clearKey = (key: string) => {
      const id = held[key];
      if (id !== undefined) {
        window.clearTimeout(id);
        window.clearInterval(id);
        held[key] = undefined;
      }
    };

    const onDown = (e: KeyboardEvent) => {
      // 输入框/富文本内不劫持按键：空格与方向键属于正被输入的内容
      const t = e.target as HTMLElement | null;
      if (
        t?.closest(
          "input, textarea, select, [contenteditable=''], [contenteditable='true']"
        )
      )
        return;
      const k = e.key;
      // 游戏正在消费按键的两种状态都拦下会滚动页面的键：
      // playing 自不必说，消行后的 clearing 460ms 窗口同样属于游戏中，
      // 否则按住 ↓ 软放时的原生按键重复会把页面滚走
      const s0 = stateRef.current;
      if (
        (s0.status === "playing" || s0.status === "clearing") &&
        ["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", " ", "z", "Z", "c", "C"].includes(k)
      ) {
        e.preventDefault();
      }
      if (e.repeat) return;
      sound.unlock();
      const s = stateRef.current;
      switch (k) {
        case "ArrowLeft":
          repeatable(k, () => dispatch({ type: "move", dx: -1 }));
          break;
        case "ArrowRight":
          repeatable(k, () => dispatch({ type: "move", dx: 1 }));
          break;
        case "ArrowDown":
          repeatable(k, () => dispatch({ type: "softDrop" }));
          break;
        case "ArrowUp":
        case "x":
        case "X":
          dispatch({ type: "rotate", dir: 1 });
          break;
        case "z":
        case "Z":
          dispatch({ type: "rotate", dir: -1 });
          break;
        case " ":
          dispatch({ type: "hardDrop" });
          break;
        case "c":
        case "C":
          dispatch({ type: "hold" });
          break;
        case "p":
        case "P":
        case "Escape":
          dispatch({ type: "togglePause" });
          break;
        case "Enter":
          if (s.status === "idle") dispatch({ type: "start" });
          if (s.status === "rest") dispatch({ type: "breathe" });
          break;
        default:
          break;
      }
    };

    const onUp = (e: KeyboardEvent) => clearKey(e.key);
    const onBlur = () => Object.keys(held).forEach(clearKey);

    window.addEventListener("keydown", onDown, { passive: false });
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
      onBlur();
    };
  }, []);

  const ghost = useMemo(() => {
    const cur = state.current;
    if (!cur || state.status !== "playing") return null;
    // 显式逐字段构造（编译器无法保留对 state.current 的展开记忆化）
    return {
      key: cur.key,
      m: cur.m,
      x: cur.x,
      y: ghostY(state.board, cur),
    };
    // state（含 current piece）任何变化都需重算落点投影
  }, [state]);

  const act = useCallback((action: Action) => {
    sound.unlock();
    dispatch(action);
  }, []);

  return { state, act, ghost };
}
