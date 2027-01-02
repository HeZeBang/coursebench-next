import { termEnum } from "@/constants/info";

/**
 * Convert a Unix timestamp (seconds) to a localized Chinese date string.
 */
export function unixToReadable(timestamp: number): string {
  if (!timestamp) return "";
  return new Date(timestamp * 1000).toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Relative time string (e.g., "3 分钟前", "2 天前")
 */
export function timeAgo(timestamp: number): string {
  const now = Math.floor(Date.now() / 1000);
  const diff = now - timestamp;
  if (diff < 60) return "刚刚";
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
  if (diff < 2592000) return `${Math.floor(diff / 86400)} 天前`;
  return unixToReadable(timestamp);
}

/**
 * Semester number (e.g. 202601 -> "2026 年 秋学期", 202602 -> "2026 年 春学期")
 * Calendar year + academic term code (1=秋, 2=春, 3=暑).
 */
export function semesterToReadable(semester: number): string {
  const year = Math.floor(semester / 100);
  const term = semester % 100;
  const termName = termEnum[term] || "";
  return `${year} 年 ${termName}`;
}

/**
 * Format academic-year label for a comment semester code (e.g. 202601 -> "2026-2027-1", 202602 -> "2025-2026-2").
 */
export function commentSemesterToAcademicCode(semester: number): string | null {
  if (!semester || semester < 200000) return null;
  const year = Math.floor(semester / 100);
  const term = semester % 100;
  if (term === 1) return `${year}-${year + 1}-1`;
  if (term === 2 || term === 3) return `${year - 1}-${year}-${term}`;
  return null;
}
