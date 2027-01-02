/**
 * Time-annealed (exponential decay) course rating engine & semester timeline helpers.
 *
 * Semester conventions in CourseBench:
 * - ELRC / Academic year string: `YYYY-(YYYY+1)-T` where:
 *     T=1: Autumn (startYear, ~Sep -> startYear + 0.75)
 *     T=2: Spring (endYear,   ~Feb -> endYear   + 0.15)
 *     T=3: Summer (endYear,   ~Jul -> endYear   + 0.50)
 * - `comments.semester` integer: `calYear * 100 + T` where `calYear` is the calendar year
 *   and `T` retains the academic term number (1=秋, 2=春, 3=暑):
 *     202602 = 2026 Spring (2025-2026-2) -> 2026.15
 *     202603 = 2026 Summer (2025-2026-3) -> 2026.50
 *     202601 = 2026 Autumn (2026-2027-1) -> 2026.75
 */

export const SCORE_DIMENSIONS = 4;

/** Exponential half-life in years (~4 regular semesters). */
export const SCORE_HALF_LIFE_YEARS = 2.0;

/** Minimum weight floor so old courses without recent comments keep valid historical scores. */
export const SCORE_MIN_WEIGHT = 0.15;

/** Window (in years) used for "recent score" & trend comparisons. */
export const RECENT_WINDOW_YEARS = 2.0;

/** Minimum number of recent comments required to call a trend ("rising" / "falling"). */
export const TREND_MIN_RECENT_COMMENTS = 3;

/** Minimum score delta (recentAvg - rawAvg) to trigger a trend badge. */
export const TREND_DELTA_THRESHOLD = 0.4;

/** A recently-offered course whose latest review is older than this is considered stale. */
export const STALE_REVIEW_AGE_YEARS = 1.5;

/** An offering within this window (in years) counts as "recently offered". */
export const RECENT_OFFERING_WINDOW_YEARS = 1.35;

export type ScoreTrend = "rising" | "falling" | "stable" | null;

export interface AnnealableCommentInput {
  scores?: number[] | null;
  score?: number[] | null;
  semester?: number | null;
  createTime?: number | null;
  post_time?: number | null;
  isFold?: boolean | null;
  is_fold?: boolean | null;
  isCovered?: boolean | null;
  is_covered?: boolean | null;
}

export interface AnnealedScoreResult {
  /** Time-decayed 4-dimension scores */
  score: number[];
  /** Unweighted historical 4-dimension scores */
  raw_score: number[];
  /** Unweighted 4-dimension scores within RECENT_WINDOW_YEARS (all zeros if none) */
  recent_score: number[];
  /** Valid non-folded comment count used in aggregation */
  valid_comment_num: number;
  /** Number of valid comments within RECENT_WINDOW_YEARS */
  recent_comment_num: number;
  /** Score shift trend compared to historical average */
  score_trend: ScoreTrend;
  /** Signed delta (recentAvg - rawAvg) when recent_comment_num >= TREND_MIN_RECENT_COMMENTS */
  score_delta: number;
  /** Latest effective comment semester code (YYYYSS) or null */
  latest_comment_semester: number | null;
  /** Latest comment decimal year or null */
  latest_comment_year: number | null;
  /** True when course is recently offered but lacks reviews within STALE_REVIEW_AGE_YEARS */
  is_stale: boolean;
}

/** Convert a Date / ms timestamp to continuous decimal year (e.g. 2026.75). */
export function timestampToDecimalYear(ms: number): number {
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  return year + (ms - start) / (end - start);
}

/** Convert a `comments.semester` integer (YYYYSS) to decimal year. */
export function commentSemesterToDecimalYear(semester: number | null | undefined): number | null {
  if (!semester || semester < 200000) return null;
  const year = Math.floor(semester / 100);
  const term = semester % 100;
  if (year < 2010 || year > 2100) return null;
  if (term === 2) return year + 0.15; // Spring (~Feb)
  if (term === 3) return year + 0.5;  // Summer (~Jul)
  if (term === 1) return year + 0.75; // Autumn (~Sep)
  return null;
}

/** Convert an ELRC academic semester string (`YYYY-YYYY-T`) to decimal year. */
export function academicSemesterToDecimalYear(sem: string | null | undefined): number | null {
  if (!sem) return null;
  const m = String(sem).trim().match(/^(\d{4})-(\d{4})-([123])$/);
  if (!m) return null;
  const startYr = Number(m[1]);
  const endYr = Number(m[2]);
  const term = Number(m[3]);
  if (term === 1) return startYr + 0.75;
  if (term === 2) return endYr + 0.15;
  if (term === 3) return endYr + 0.5;
  return null;
}

/** Convert an ELRC academic semester string (`YYYY-YYYY-T`) to `comments.semester` (YYYYSS). */
export function academicSemesterToCommentCode(sem: string | null | undefined): number | null {
  if (!sem) return null;
  const m = String(sem).trim().match(/^(\d{4})-(\d{4})-([123])$/);
  if (!m) return null;
  const startYr = Number(m[1]);
  const endYr = Number(m[2]);
  const term = Number(m[3]);
  const calYr = term === 1 ? startYr : endYr;
  return calYr * 100 + term;
}

/**
 * Determine the effective decimal year of a comment.
 *
 * Uses `semester` primarily (not `updateTime`, so typo edits never rejuvenate an old rating).
 * Guards against cross-year user mis-selection (e.g., picking "2026 秋" in Jan 2026 when
 * reviewing the just-finished 2025 秋): if `semester` is > 0.35 years after `createTime`,
 * clamp to `createTime`.
 */
export function getEffectiveCommentYear(
  semester: number | null | undefined,
  createTimeSec: number | null | undefined,
  nowYear: number,
): number {
  const semYear = commentSemesterToDecimalYear(semester);
  const postYear =
    createTimeSec && createTimeSec > 0
      ? timestampToDecimalYear(createTimeSec * 1000)
      : null;

  if (semYear !== null && postYear !== null) {
    // If semester looks noticeably in the future relative to when the comment was posted,
    // treat it as a cross-year mis-selection and fall back to the actual post time.
    if (semYear > postYear + 0.35) {
      return Math.min(postYear, nowYear);
    }
    return Math.min(semYear, nowYear);
  }
  if (semYear !== null) return Math.min(semYear, nowYear);
  if (postYear !== null) return Math.min(postYear, nowYear);
  return nowYear;
}

/**
 * Compute exponential decay weight for a single comment.
 */
export function commentDecayWeight(
  commentDecimalYear: number,
  referenceDecimalYear: number,
  halfLifeYears = SCORE_HALF_LIFE_YEARS,
  minWeight = SCORE_MIN_WEIGHT,
): number {
  const ageYears = Math.max(0, referenceDecimalYear - commentDecimalYear);
  const decayed = Math.pow(2, -ageYears / halfLifeYears);
  return Math.max(minWeight, decayed);
}

/**
 * Check whether a course's `latest_semester` indicates it was offered recently.
 */
export function isRecentlyOffered(
  latestSemester: string | null | undefined,
  nowMs = Date.now(),
): boolean {
  const offeringYear = academicSemesterToDecimalYear(latestSemester);
  if (offeringYear === null) return false;
  const nowYear = timestampToDecimalYear(nowMs);
  return nowYear - offeringYear <= RECENT_OFFERING_WINDOW_YEARS;
}

/**
 * Suggest a sensible default `(year, term)` pair for the comment editor
 * based on the current date, preventing cross-year mis-selections in Jan/Feb.
 *
 * - Jan–Feb: previous calendar year's Autumn term (e.g. Jan 2027 -> 2026 秋)
 * - Mar–Jul: current calendar year's Spring term (e.g. Jun 2026 -> 2026 春)
 * - Aug–Sep: current calendar year's Summer term (e.g. Aug 2026 -> 2026 暑)
 * - Oct–Dec: current calendar year's Autumn term (e.g. Dec 2026 -> 2026 秋)
 */
export function getDefaultCommentSemester(now = new Date()): {
  year: string;
  term: string;
} {
  const y = now.getFullYear();
  const m = now.getMonth() + 1; // 1..12
  if (m <= 2) {
    return { year: String(y - 1), term: "01" }; // Previous year's Autumn just ended
  }
  if (m <= 7) {
    return { year: String(y), term: "02" }; // Current year's Spring
  }
  if (m <= 9) {
    return { year: String(y), term: "03" }; // Current year's Summer
  }
  return { year: String(y), term: "01" }; // Current year's Autumn
}

function meanOfDimensions(dims: number[]): number {
  if (!dims || dims.length === 0) return 0;
  return dims.reduce((a, b) => a + b, 0) / dims.length;
}

/**
 * Compute time-annealed scores, raw historical scores, recent scores, trend, and staleness
 * for a list of comments belonging to a course or course group.
 */
export function computeAnnealedScores(
  commentList: AnnealableCommentInput[],
  options?: {
    nowMs?: number;
    latestSemester?: string | null;
    halfLifeYears?: number;
    minWeight?: number;
  },
): AnnealedScoreResult {
  const nowMs = options?.nowMs ?? Date.now();
  const nowYear = timestampToDecimalYear(nowMs);
  const halfLife = options?.halfLifeYears ?? SCORE_HALF_LIFE_YEARS;
  const minWeight = options?.minWeight ?? SCORE_MIN_WEIGHT;

  const weightedSums = new Array(SCORE_DIMENSIONS).fill(0);
  let totalWeight = 0;

  const rawSums = new Array(SCORE_DIMENSIONS).fill(0);
  let validCount = 0;

  const recentSums = new Array(SCORE_DIMENSIONS).fill(0);
  let recentCount = 0;

  let latestYear: number | null = null;
  let latestSemesterCode: number | null = null;

  for (const c of commentList) {
    if (c.isFold || c.is_fold || c.isCovered || c.is_covered) continue;
    const arr = c.scores ?? c.score;
    if (!arr || arr.length < SCORE_DIMENSIONS) continue;

    // Validate all 4 dimensions are numeric and positive
    let valid = true;
    for (let i = 0; i < SCORE_DIMENSIONS; i++) {
      const v = Number(arr[i]);
      if (!Number.isFinite(v) || v <= 0) {
        valid = false;
        break;
      }
    }
    if (!valid) continue;

    const createSec = c.createTime ?? c.post_time ?? null;
    const effectiveYear = getEffectiveCommentYear(c.semester, createSec, nowYear);
    const weight = commentDecayWeight(effectiveYear, nowYear, halfLife, minWeight);

    validCount++;
    totalWeight += weight;

    for (let i = 0; i < SCORE_DIMENSIONS; i++) {
      const v = Number(arr[i]);
      weightedSums[i] += v * weight;
      rawSums[i] += v;
    }

    if (nowYear - effectiveYear <= RECENT_WINDOW_YEARS) {
      recentCount++;
      for (let i = 0; i < SCORE_DIMENSIONS; i++) {
        recentSums[i] += Number(arr[i]);
      }
    }

    if (latestYear === null || effectiveYear > latestYear) {
      latestYear = effectiveYear;
      if (c.semester && c.semester > 200000) {
        // Avoid displaying mis-selected future semester as latest semester code
        const semYr = commentSemesterToDecimalYear(c.semester);
        const postYr =
          createSec && createSec > 0 ? timestampToDecimalYear(createSec * 1000) : null;
        if (semYr !== null && (postYr === null || semYr <= postYr + 0.35)) {
          latestSemesterCode = c.semester;
        }
      }
    }
  }

  const score =
    totalWeight > 0
      ? weightedSums.map((s) => s / totalWeight)
      : new Array(SCORE_DIMENSIONS).fill(0);

  const raw_score =
    validCount > 0
      ? rawSums.map((s) => s / validCount)
      : new Array(SCORE_DIMENSIONS).fill(0);

  const recent_score =
    recentCount > 0
      ? recentSums.map((s) => s / recentCount)
      : new Array(SCORE_DIMENSIONS).fill(0);

  let score_trend: ScoreTrend = null;
  let score_delta = 0;
  if (recentCount >= TREND_MIN_RECENT_COMMENTS && validCount > recentCount) {
    const recentAvg = meanOfDimensions(recent_score);
    const rawAvg = meanOfDimensions(raw_score);
    score_delta = Math.round((recentAvg - rawAvg) * 100) / 100;
    if (score_delta >= TREND_DELTA_THRESHOLD) {
      score_trend = "rising";
    } else if (score_delta <= -TREND_DELTA_THRESHOLD) {
      score_trend = "falling";
    } else {
      score_trend = "stable";
    }
  }

  const recentlyOffered = isRecentlyOffered(options?.latestSemester, nowMs);
  const is_stale =
    recentlyOffered &&
    (latestYear === null || nowYear - latestYear > STALE_REVIEW_AGE_YEARS);

  return {
    score,
    raw_score,
    recent_score,
    valid_comment_num: validCount,
    recent_comment_num: recentCount,
    score_trend,
    score_delta,
    latest_comment_semester: latestSemesterCode,
    latest_comment_year: latestYear,
    is_stale,
  };
}
