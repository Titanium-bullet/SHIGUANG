// ————————————————————————————————————————————————
// 颜料级混色算法：RYB 减法混合 + 体积加权
// （按 Downloads/minimalist-color-mixing-widget 的 lib/color.ts 标准移植）
//
// 设计目标：
// - 无需保留历史：盘子里永远只存「当前颜色 + 当前体积」
// - 无尽叠加：每次倒入只做  C_new = mix(C_dish, C_tube, t)
//   其中 t = V_tube / (V_dish + V_tube)
// - 看起来像真颜料：蓝 + 黄 = 绿（普通 RGB 平均会得到灰）
//
// 实现：RGB -> RYB -> 按体积线性插值 -> RGB
// RYB 转换沿用 Gossett & Chen / insanit.net 的经典近似
//（bahamas10/node-rgb2ryb 的 JS 移植，MIT/LGPL）
// ————————————————————————————————————————————————

export type RGB = [number, number, number];
export type RYB = [number, number, number];

export const TUBE_CAP_ML = 12;
export const DISH_CAP_ML = 60;

export function clamp255(n: number): number {
  return Math.min(255, Math.max(0, Math.round(n)));
}

export function hexToRgb(hex: string): RGB {
  let h = hex.replace("#", "").trim();
  if (h.length === 3) {
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  }
  const num = parseInt(h, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function rgbToHex(rgb: RGB): string {
  const [r, g, b] = rgb.map(clamp255);
  return (
    "#" +
    [r, g, b]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

/** RGB(0-255) -> RYB(0-255) */
export function rgb2ryb(color: RGB): RYB {
  let [r, g, b] = color;
  // 去掉白色分量
  const w = Math.min(r, g, b);
  r -= w;
  g -= w;
  b -= w;

  const mg = Math.max(r, g, b);

  // 从红+绿中提取黄色
  let y = Math.min(r, g);
  r -= y;
  g -= y;

  // 蓝绿同时出现时各减半以保留动态范围
  if (b > 0 && g > 0) {
    b /= 2;
    g /= 2;
  }

  // 重新分配剩余绿色
  y += g;
  b += g;

  // 归一化
  const my = Math.max(r, y, b);
  if (my > 0) {
    const n = mg / my;
    r *= n;
    y *= n;
    b *= n;
  }

  // 加回白色
  r += w;
  y += w;
  b += w;
  return [r, y, b];
}

/** RYB(0-255) -> RGB(0-255) */
export function ryb2rgb(color: RYB): RGB {
  let [r, y, b] = color;
  const w = Math.min(r, y, b);
  r -= w;
  y -= w;
  b -= w;

  const my = Math.max(r, y, b);

  // 从黄+蓝中提取绿色
  let g = Math.min(y, b);
  y -= g;
  b -= g;

  if (b > 0 && g > 0) {
    b *= 2;
    g *= 2;
  }

  // 重新分配剩余黄色
  r += y;
  g += y;

  const mg = Math.max(r, g, b);
  if (mg > 0) {
    const n = my / mg;
    r *= n;
    g *= n;
    b *= n;
  }

  r += w;
  g += w;
  b += w;
  return [r, g, b];
}

export interface MixResult {
  hex: string;
  rgb: RGB;
  /** 本次新颜色占比 0..1 */
  t: number;
  totalMl: number;
}

/**
 * 核心混合函数：盘中颜色 + 试管颜色 -> 新盘中颜色。
 * 无需任何历史记录，纯函数，可无尽调用。
 */
export function mixPigment(
  dishHex: string | null,
  dishMl: number,
  tubeHex: string,
  tubeMl: number
): MixResult {
  const tubeRgb = hexToRgb(tubeHex);
  if (!dishHex || dishMl <= 0.001) {
    return { hex: tubeHex.toUpperCase(), rgb: tubeRgb, t: 1, totalMl: tubeMl };
  }
  const dishRgb = hexToRgb(dishHex);
  const dishRyb = rgb2ryb(dishRgb);
  const tubeRyb = rgb2ryb(tubeRgb);

  const total = dishMl + tubeMl;
  const t = tubeMl / total;

  const mixedRyb: RYB = [
    dishRyb[0] * (1 - t) + tubeRyb[0] * t,
    dishRyb[1] * (1 - t) + tubeRyb[1] * t,
    dishRyb[2] * (1 - t) + tubeRyb[2] * t,
  ];
  const mixedRgb = ryb2rgb(mixedRyb).map(clamp255) as RGB;
  return {
    hex: rgbToHex(mixedRgb),
    rgb: mixedRgb,
    t,
    totalMl: Math.min(DISH_CAP_ML, total),
  };
}
