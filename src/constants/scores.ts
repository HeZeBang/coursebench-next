export interface ScoreLabel {
  label: string;
  color: string;
}

export const scoreInfo: ScoreLabel[] = [
  { label: "数据不足", color: "#757575" },
  { label: "差评如潮", color: "#b71c1c" },
  { label: "特别差评", color: "#d32f2f" },
  { label: "多半差评", color: "#ef6c00" },
  { label: "褒贬不一", color: "#fbc02d" },
  { label: "多半好评", color: "#7cb342" },
  { label: "特别好评", color: "#558b2f" },
  { label: "好评如潮", color: "#2e7d32" },
];

export const gradingInfo = {
  quality: ["很差", "较差", "一般", "较好", "很好"],
  workload: [">8h", "4-8h", "2-4h", "1-2h", "<1h"],
  difficulty: ["很难", "较难", "适中", "偏易", "简单"],
  distribution: ["很差", "较差", "一般", "较好", "很好"],
  color: ["#d32f2f", "#ef6c00", "#fbc02d", "#689f38", "#2e7d32"],
} as const;

export const judgeItems = [
  "课程质量",
  "作业用时",
  "考核难度",
  "给分情况",
] as const;
export type JudgeItem = (typeof judgeItems)[number];
export const judgeToKey = {
  课程质量: "quality",
  作业用时: "workload",
  考核难度: "difficulty",
  给分情况: "distribution",
} as const satisfies Record<JudgeItem, keyof typeof gradingInfo>;

export const gradingEmojis = ["😭", "☹️", "🙁", "🙂", "😊"] as const;

/** Minimum comment count to display a score (otherwise "数据不足") */
export const ENOUGH_DATA_THRESHOLD = 3;

/**
 * Get the score label & color for a given score value.
 * score range: 1 ~ 5 (float), mapped to scoreInfo indices 1-6
 * If commentCount < threshold, returns scoreInfo[0] ("数据不足")
 */
export function getScoreInfo(score: number, commentCount: number): ScoreLabel {
  if (commentCount < ENOUGH_DATA_THRESHOLD || score <= 0) return scoreInfo[0];
  const rounded = Math.round(score);
  if (rounded <= 1) return scoreInfo[1];
  if (rounded >= 5) return scoreInfo[6];
  return scoreInfo[rounded];
}

export function getJudgeInfo(
  idx: number,
  value: number,
): { label: string; color: string } {
  const index = Math.min(Math.max(Math.round(value), 1), 5) - 1;

  return {
    label: gradingInfo[judgeToKey[judgeItems[idx]]][index],
    color: gradingInfo.color[index],
  };
}

/**
 * Compute readable foreground text color (dark ink or white) for a hex background
 * based on W3C relative luminance (MD2 WCAG AA legibility).
 */
export function getContrastTextColor(hex: string): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#ffffff";
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.42 ? "rgba(0, 0, 0, 0.87)" : "#ffffff";
}
