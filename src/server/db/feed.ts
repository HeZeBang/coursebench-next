/**
 * Whole-database aggregation engine for the experimental `/feed` discovery experience.
 *
 * Computes:
 * - Curated discovery overview (community pulse, featured recent-offering gems,
 *   polarizing positive-vs-critical pairs, score-shift courses, courses needing fresh
 *   reviews/updates, and 4-dimension quick picks) with deterministic seed rotation.
 * - Multi-tab ranked review stream (`recommended`, `latest`, `discussed`, `longform`)
 *   enriched with reply counts, preview replies, freshness badges, and recent-offering flags.
 */
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "./index";
import {
  comments,
  courses,
  courseSections,
  replies,
  users,
} from "./schema";
import { buildCommentResponsesBatch } from "./queries";
import {
  academicSemesterToDecimalYear,
  computeAnnealedScores,
  getEffectiveCommentYear,
  isRecentlyOffered,
  timestampToDecimalYear,
} from "@/utils/annealedScore";
import type {
  Comment,
  DimensionCoursePick,
  DimensionPresetKey,
  FeedCommentItem,
  FeedFreshnessTag,
  FeedOverviewData,
  FeedReplyPreview,
  FeedStreamData,
  FeedTab,
  NeedsReviewCourseItem,
  PolarizingCourseItem,
  TrendingShiftCourseItem,
} from "@/types";

const SUBSTANTIVE_UPDATE_MIN_GAP_SEC = 7 * 86400;
const RECENT_UPDATE_WINDOW_SEC = 180 * 86400;
const THIRTY_DAYS_SEC = 30 * 86400;

function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function makeExcerpt(text: string, maxLen = 96): string {
  const clean = stripMarkdown(text);
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen).trim()}…`;
}

function seededUnit(id: number, seed: number): number {
  let x = (Math.imul(id ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seed + 1, 0xc2b2ae35)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d) >>> 0;
  x ^= x >>> 15;
  return x / 0xffffffff;
}

function avg4(scores: number[] | null | undefined): number {
  if (!scores || scores.length < 4) return 0;
  return (Number(scores[0]) + Number(scores[1]) + Number(scores[2]) + Number(scores[3])) / 4;
}

function computeStdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function authorLabel(
  user: { nickName: string | null; isAnonymous: boolean | null } | undefined,
  isAnonymous: boolean | null | undefined,
): string {
  if (isAnonymous || !user) return "匿名同学";
  return user.nickName || "匿名同学";
}

function isSubstantiveAuthorUpdate(createTime: number | null, updateTime: number | null): boolean {
  if (!createTime || !updateTime) return false;
  return updateTime - createTime >= SUBSTANTIVE_UPDATE_MIN_GAP_SEC;
}

function classifyFreshnessTag(params: {
  effectiveYear: number;
  nowYear: number;
  isRecentOffering: boolean;
  isRecentAuthorUpdate: boolean;
  netLikes: number;
  contentLength: number;
}): FeedFreshnessTag {
  const {
    effectiveYear,
    nowYear,
    isRecentOffering,
    isRecentAuthorUpdate,
    netLikes,
    contentLength,
  } = params;
  if (isRecentAuthorUpdate) return "author_updated";
  const ageYears = Math.max(0, nowYear - effectiveYear);
  if (ageYears <= 1.25) return "recent_semester";
  if (isRecentOffering && (netLikes >= 4 || contentLength >= 260)) {
    return "classic_gem";
  }
  return "historical";
}

interface ReplyMeta {
  count: number;
  latestTime: number;
  previewRow: {
    id: number;
    content: string | null;
    userId: number | null;
    isAnonymous: boolean | null;
    createTime: number | null;
    like: number | null;
  } | null;
}

async function loadReplyMetaMap() {
  const replyRows = await db
    .select({
      id: replies.id,
      commentId: replies.commentId,
      content: replies.content,
      userId: replies.userId,
      isAnonymous: replies.isAnonymous,
      createTime: replies.createTime,
      like: replies.like,
    })
    .from(replies)
    .where(and(isNull(replies.deletedAt), eq(replies.isFold, false)));

  const nowSec = Math.floor(Date.now() / 1000);
  let replies30d = 0;

  const map = new Map<number, ReplyMeta>();
  for (const r of replyRows) {
    if (r.commentId == null) continue;
    const t = r.createTime ?? 0;
    if (nowSec - t <= THIRTY_DAYS_SEC) replies30d++;

    const existing = map.get(r.commentId);
    if (!existing) {
      map.set(r.commentId, {
        count: 1,
        latestTime: t,
        previewRow: r,
      });
    } else {
      existing.count++;
      if (t > existing.latestTime) {
        existing.latestTime = t;
      }
      // Prefer the reply with higher likes, breaking ties by recency
      const cur = existing.previewRow;
      if (
        !cur ||
        (r.like ?? 0) > (cur.like ?? 0) ||
        ((r.like ?? 0) === (cur.like ?? 0) && t > (cur.createTime ?? 0))
      ) {
        existing.previewRow = r;
      }
    }
  }

  return { replyMetaMap: map, replies30d };
}

async function hydrateReplyPreviews(
  commentIds: number[],
  replyMetaMap: Map<number, ReplyMeta>,
): Promise<Map<number, FeedReplyPreview>> {
  const userIds = new Set<number>();
  for (const cid of commentIds) {
    const p = replyMetaMap.get(cid)?.previewRow;
    if (p && !p.isAnonymous && p.userId != null) {
      userIds.add(p.userId);
    }
  }

  const userRows =
    userIds.size > 0
      ? await db
          .select({
            id: users.id,
            nickName: users.nickName,
            isAnonymous: users.isAnonymous,
          })
          .from(users)
          .where(inArray(users.id, [...userIds]))
      : [];
  const userMap = new Map(userRows.map((u) => [u.id, u]));

  const previews = new Map<number, FeedReplyPreview>();
  for (const cid of commentIds) {
    const p = replyMetaMap.get(cid)?.previewRow;
    if (!p || !p.content) continue;
    const u = p.userId != null ? userMap.get(p.userId) : undefined;
    previews.set(cid, {
      id: p.id,
      content: makeExcerpt(p.content, 80),
      author_name: authorLabel(u, p.isAnonymous),
      post_time: p.createTime ?? 0,
      like: p.like ?? 0,
    });
  }
  return previews;
}

async function enrichCommentsToFeedItems(
  commentRows: (typeof comments.$inferSelect)[],
  viewerId: number,
  courseOfferingMap: Map<number, { latestSemester: string | null; isRecent: boolean }>,
  replyMetaMap: Map<number, ReplyMeta>,
  nowMs: number,
): Promise<FeedCommentItem[]> {
  if (commentRows.length === 0) return [];
  const nowYear = timestampToDecimalYear(nowMs);
  const nowSec = Math.floor(nowMs / 1000);

  const [baseComments, replyPreviewMap] = await Promise.all([
    buildCommentResponsesBatch(commentRows, viewerId),
    hydrateReplyPreviews(
      commentRows.map((r) => r.id),
      replyMetaMap,
    ),
  ]);

  const rowMap = new Map(commentRows.map((r) => [r.id, r]));

  return (baseComments as Comment[])
    .filter((c) => c.course != null)
    .map((c) => {
      const raw = rowMap.get(c.id);
      const offering = courseOfferingMap.get(c.course.id);
      const isRecentOffering = offering?.isRecent ?? false;
      const replyMeta = replyMetaMap.get(c.id);
      const effectiveYear = getEffectiveCommentYear(
        c.semester,
        c.post_time,
        nowYear,
      );
      const substantiveUpdate = isSubstantiveAuthorUpdate(
        c.post_time,
        c.update_time,
      );
      const isRecentAuthorUpdate =
        substantiveUpdate && nowSec - c.update_time <= RECENT_UPDATE_WINDOW_SEC;
      const netLikes = (c.like ?? 0) - (c.dislike ?? 0);
      const cleanLen = stripMarkdown(raw?.content ?? c.content ?? "").length;

      return {
        ...c,
        reply_count: replyMeta?.count ?? 0,
        latest_reply_time: replyMeta?.latestTime ?? null,
        top_reply: replyPreviewMap.get(c.id) ?? null,
        freshness_tag: classifyFreshnessTag({
          effectiveYear,
          nowYear,
          isRecentOffering,
          isRecentAuthorUpdate,
          netLikes,
          contentLength: cleanLen,
        }),
        is_recent_offering: isRecentOffering,
        latest_offering_semester: offering?.latestSemester ?? null,
        is_author_updated: substantiveUpdate,
      };
    });
}

function computeFeedRankScore(params: {
  id: number;
  like: number;
  dislike: number;
  contentLen: number;
  replyCount: number;
  reward: number;
  effectiveYear: number;
  nowYear: number;
  isRecentOffering: boolean;
  isRecentAuthorUpdate: boolean;
  seed: number;
}): number {
  const {
    id,
    like,
    dislike,
    contentLen,
    replyCount,
    reward,
    effectiveYear,
    nowYear,
    isRecentOffering,
    isRecentAuthorUpdate,
    seed,
  } = params;

  const netLikes = Math.max(0, like - dislike);
  // Diminishing returns on length so 200–1200 char substantive reviews are rewarded
  // while 1-line reviews stay lower without over-rewarding 10k-char dumps.
  const lengthBonus =
    contentLen < 30
      ? 0.3
      : Math.min(3.2, Math.log1p(contentLen / 60) * 1.15);

  const qualitySignal =
    1.2 +
    Math.log1p(netLikes) * 2.2 +
    lengthBonus +
    Math.log1p(replyCount) * 1.5 +
    (reward > 0 ? 1.5 : 0);

  const offeringBoost = isRecentOffering ? 1.55 : 0.78;
  const updateBoost = isRecentAuthorUpdate ? 1.35 : 1.0;

  const ageYears = Math.max(0, nowYear - effectiveYear);
  const ageSemesters = ageYears * 2.2;
  const decay = 1 / Math.pow(1 + ageSemesters * 0.42, 0.85);

  // Subtle +/-12% deterministic rotation so "换一批" refreshes the mix while preserving quality
  const jitter = 0.88 + seededUnit(id, seed) * 0.24;

  return qualitySignal * offeringBoost * updateBoost * decay * jitter;
}

/** Daily rotating default seed so returning visitors see fresh highlights each day. */
export function getDailyFeedSeed(): number {
  return Math.max(1, Math.floor(Date.now() / (24 * 60 * 60 * 1000)) % 997);
}

/**
 * Fetch the curated `/feed` overview payload (pulse, featured gems, polarizing pairs,
 * score shifts, courses needing fresh reviews, 4-dimension quick picks).
 */
export async function getFeedOverview(
  viewerId: number,
  seed = 1,
): Promise<FeedOverviewData> {
  const nowMs = Date.now();
  const nowYear = timestampToDecimalYear(nowMs);
  const nowSec = Math.floor(nowMs / 1000);

  const [courseRows, commentRows, sectionRows, replyStats] = await Promise.all([
    db.select().from(courses).where(isNull(courses.deletedAt)),
    db
      .select()
      .from(comments)
      .where(
        and(
          isNull(comments.deletedAt),
          eq(comments.isFold, false),
          eq(comments.isCovered, false),
        ),
      ),
    db
      .select({
        courseId: courseSections.courseId,
        semester: courseSections.semester,
        studentCount: courseSections.studentCount,
        elrcHits: courseSections.elrcHits,
      })
      .from(courseSections)
      .where(isNull(courseSections.deletedAt)),
    loadReplyMetaMap(),
  ]);

  const { replyMetaMap, replies30d } = replyStats;

  // Determine latest offering semester & student_count/elrc_hits per course from course_sections
  let globalLatestOfferingSem: string | null = null;
  let globalLatestOfferingYear = 0;

  const sectionStatsByCourse = new Map<
    number,
    { latestSem: string | null; latestSemYear: number; recentStudentCount: number; recentHits: number }
  >();

  for (const s of sectionRows) {
    const semYr = academicSemesterToDecimalYear(s.semester) ?? 0;
    if (semYr > globalLatestOfferingYear) {
      globalLatestOfferingYear = semYr;
      globalLatestOfferingSem = s.semester;
    }

    const entry = sectionStatsByCourse.get(s.courseId) ?? {
      latestSem: null,
      latestSemYear: 0,
      recentStudentCount: 0,
      recentHits: 0,
    };

    if (semYr > entry.latestSemYear) {
      entry.latestSemYear = semYr;
      entry.latestSem = s.semester;
    }
    if (isRecentlyOffered(s.semester, nowMs)) {
      entry.recentStudentCount = Math.max(
        entry.recentStudentCount,
        s.studentCount ?? 0,
      );
      entry.recentHits = Math.max(entry.recentHits, s.elrcHits ?? 0);
    }
    sectionStatsByCourse.set(s.courseId, entry);
  }

  const courseMap = new Map(courseRows.map((c) => [c.id, c]));
  const courseOfferingMap = new Map<
    number,
    { latestSemester: string | null; isRecent: boolean }
  >();

  let recentOfferingCourseCount = 0;
  for (const c of courseRows) {
    const secStat = sectionStatsByCourse.get(c.id);
    const latestSem = c.latestSemester || secStat?.latestSem || null;
    const recent = isRecentlyOffered(latestSem, nowMs);
    if (recent) recentOfferingCourseCount++;
    courseOfferingMap.set(c.id, { latestSemester: latestSem, isRecent: recent });
  }

  // Group comments by course & count recent 30d comments
  let comments30d = 0;
  const commentsByCourse = new Map<number, (typeof comments.$inferSelect)[]>();
  for (const cm of commentRows) {
    if (cm.courseId == null || !courseMap.has(cm.courseId)) continue;
    if (nowSec - (cm.createTime ?? 0) <= THIRTY_DAYS_SEC) comments30d++;
    const arr = commentsByCourse.get(cm.courseId) ?? [];
    arr.push(cm);
    commentsByCourse.set(cm.courseId, arr);
  }

  // 1) Featured reviews: high quality, prioritizing recently offered courses, unique courses
  const scoredCandidates = commentRows
    .filter((cm) => cm.courseId != null && courseMap.has(cm.courseId))
    .map((cm) => {
      const offering = courseOfferingMap.get(cm.courseId!);
      const isRecentOffering = offering?.isRecent ?? false;
      const effectiveYear = getEffectiveCommentYear(
        cm.semester,
        cm.createTime,
        nowYear,
      );
      const cleanLen = stripMarkdown(cm.content ?? "").length;
      const replyCount = replyMetaMap.get(cm.id)?.count ?? 0;
      const substantiveUpdate = isSubstantiveAuthorUpdate(
        cm.createTime,
        cm.updateTime,
      );
      const isRecentAuthorUpdate =
        substantiveUpdate &&
        nowSec - (cm.updateTime ?? 0) <= RECENT_UPDATE_WINDOW_SEC;

      const score = computeFeedRankScore({
        id: cm.id,
        like: cm.like ?? 0,
        dislike: cm.dislike ?? 0,
        contentLen: cleanLen,
        replyCount,
        reward: cm.reward ?? 0,
        effectiveYear,
        nowYear,
        isRecentOffering,
        isRecentAuthorUpdate,
        seed,
      });

      const isClassicGem =
        isRecentOffering &&
        nowYear - effectiveYear > 1.5 &&
        ((cm.like ?? 0) - (cm.dislike ?? 0) >= 4 || cleanLen >= 300);

      return { cm, score, cleanLen, isRecentOffering, isClassicGem };
    })
    .filter((x) => x.cleanLen >= 40)
    .sort((a, b) => b.score - a.score);

  const featuredRows: (typeof comments.$inferSelect)[] = [];
  const featuredCourseIds = new Set<number>();

  // First pick up to 3 top fresh/overall candidates on recently offered courses
  for (const item of scoredCandidates) {
    if (featuredRows.length >= 3) break;
    if (!item.isRecentOffering || featuredCourseIds.has(item.cm.courseId!)) continue;
    featuredRows.push(item.cm);
    featuredCourseIds.add(item.cm.courseId!);
  }
  // Pick 1 resurfaced classic gem whose course is currently offered again
  for (const item of scoredCandidates) {
    if (featuredRows.length >= 4) break;
    if (!item.isClassicGem || featuredCourseIds.has(item.cm.courseId!)) continue;
    featuredRows.push(item.cm);
    featuredCourseIds.add(item.cm.courseId!);
  }
  // Fill remaining slots if fewer than 4
  for (const item of scoredCandidates) {
    if (featuredRows.length >= 4) break;
    if (featuredCourseIds.has(item.cm.courseId!)) continue;
    featuredRows.push(item.cm);
    featuredCourseIds.add(item.cm.courseId!);
  }

  const featured = await enrichCommentsToFeedItems(
    featuredRows,
    viewerId,
    courseOfferingMap,
    replyMetaMap,
    nowMs,
  );

  // 2) Per-course annealed stats, polarizing pairs, trending shifts, needs reviews, 4-dim picks
  const polarizingCandidates: {
    course: typeof courses.$inferSelect;
    stddev: number;
    avgScore: number;
    commentNum: number;
    isRecentOffering: boolean;
    posRow: typeof comments.$inferSelect;
    negRow: typeof comments.$inferSelect;
    rankScore: number;
  }[] = [];

  const trendingCandidates: TrendingShiftCourseItem[] = [];
  const needsFirstReview: NeedsReviewCourseItem[] = [];
  const needsStaleUpdate: NeedsReviewCourseItem[] = [];

  const dimBuckets: Record<
    DimensionPresetKey,
    { pick: DimensionCoursePick; sortScore: number }[]
  > = {
    high_quality: [],
    easy_high_gpa: [],
    hardcore: [],
    hidden_gems: [],
  };

  const randomCoursePool: number[] = [];

  for (const c of courseRows) {
    const cComments = commentsByCourse.get(c.id) ?? [];
    const offering = courseOfferingMap.get(c.id);
    const isRecentOffering = offering?.isRecent ?? false;
    const latestSem = offering?.latestSemester ?? null;
    const secStat = sectionStatsByCourse.get(c.id);

    const annealed = computeAnnealedScores(cComments, {
      nowMs,
      latestSemester: latestSem,
    });

    const annealedAvg = avg4(annealed.score);
    const rawAvg = avg4(annealed.raw_score);
    const recentAvg = avg4(annealed.recent_score);

    if (isRecentOffering && annealed.valid_comment_num >= 1) {
      randomCoursePool.push(c.id);
    }

    // Trending shifts
    if (
      (annealed.score_trend === "rising" || annealed.score_trend === "falling") &&
      annealed.valid_comment_num >= 5
    ) {
      trendingCandidates.push({
        course_id: c.id,
        course_code: c.code || "",
        course_name: c.name || "",
        institute: c.institute || "",
        latest_semester: latestSem,
        comment_num: annealed.valid_comment_num,
        recent_comment_num: annealed.recent_comment_num,
        raw_avg: Math.round(rawAvg * 10) / 10,
        recent_avg: Math.round(recentAvg * 10) / 10,
        annealed_avg: Math.round(annealedAvg * 10) / 10,
        delta: Math.round(annealed.score_delta * 10) / 10,
        trend: annealed.score_trend,
      });
    }

    // Needs fresh reviews / stale updates (only recently offered courses)
    if (isRecentOffering) {
      const popularity = (secStat?.recentStudentCount ?? 0) * 3 + (secStat?.recentHits ?? 0) * 0.05;
      if (annealed.valid_comment_num < 3 && popularity > 0) {
        needsFirstReview.push({
          course_id: c.id,
          course_code: c.code || "",
          course_name: c.name || "",
          institute: c.institute || "",
          latest_semester: latestSem,
          credit: c.credit ?? 0,
          student_count: secStat?.recentStudentCount || null,
          comment_num: annealed.valid_comment_num,
          latest_comment_semester: annealed.latest_comment_semester,
          reason: "first_review",
        });
      } else if (annealed.is_stale && annealed.valid_comment_num >= 3) {
        needsStaleUpdate.push({
          course_id: c.id,
          course_code: c.code || "",
          course_name: c.name || "",
          institute: c.institute || "",
          latest_semester: latestSem,
          credit: c.credit ?? 0,
          student_count: secStat?.recentStudentCount || null,
          comment_num: annealed.valid_comment_num,
          latest_comment_semester: annealed.latest_comment_semester,
          reason: "stale_update",
        });
      }
    }

    // Polarizing courses (>= 4 valid comments with meaningful positive & critical reviews)
    if (cComments.length >= 4) {
      const scored = cComments
        .map((cm) => ({
          cm,
          s: avg4(cm.scores),
          cleanLen: stripMarkdown(cm.content ?? "").length,
        }))
        .filter((x) => x.s > 0 && x.cleanLen >= 18);

      if (scored.length >= 4) {
        const stddev = computeStdDev(scored.map((x) => x.s));
        const posList = scored
          .filter((x) => x.s >= 3.75)
          .sort(
            (a, b) =>
              b.s - a.s ||
              (b.cm.like ?? 0) - (a.cm.like ?? 0) ||
              b.cleanLen - a.cleanLen,
          );
        const negList = scored
          .filter((x) => x.s <= 3.0)
          .sort(
            (a, b) =>
              a.s - b.s ||
              (b.cm.like ?? 0) - (a.cm.like ?? 0) ||
              b.cleanLen - a.cleanLen,
          );

        if (stddev >= 0.7 && posList.length > 0 && negList.length > 0) {
          const jitter = 0.9 + seededUnit(c.id + 17, seed) * 0.2;
          polarizingCandidates.push({
            course: c,
            stddev,
            avgScore: annealedAvg,
            commentNum: annealed.valid_comment_num,
            isRecentOffering,
            posRow: posList[0].cm,
            negRow: negList[0].cm,
            rankScore:
              stddev *
              (isRecentOffering ? 1.35 : 0.85) *
              Math.log1p(scored.length) *
              jitter,
          });
        }
      }
    }

    // 4-dimension quick exploration buckets (require >= 3 valid comments)
    if (annealed.valid_comment_num >= 3) {
      const [q, w, d, g] = annealed.score;
      const offeringWeight = isRecentOffering ? 1.25 : 0.75;
      const jitter = 0.9 + seededUnit(c.id + 53, seed) * 0.2;
      const basePick = (highlightLabel: string): DimensionCoursePick => ({
        course_id: c.id,
        course_code: c.code || "",
        course_name: c.name || "",
        institute: c.institute || "",
        credit: c.credit ?? 0,
        score: annealed.score,
        avg_score: Math.round(annealedAvg * 10) / 10,
        comment_num: annealed.valid_comment_num,
        latest_semester: latestSem,
        highlight_label: highlightLabel,
      });

      // 高质好课: 课程质量高 + 综合好
      if (q >= 4.2 && annealedAvg >= 4.0) {
        dimBuckets.high_quality.push({
          pick: basePick(`质量 ${q.toFixed(1)} · 给分 ${g.toFixed(1)}`),
          sortScore: (q * 1.3 + annealedAvg) * offeringWeight * jitter,
        });
      }

      // 轻松高绩: 作业少 (w>=3.8) + 给分好 (g>=4.2) + 难度偏易 (d>=3.5)
      if (w >= 3.8 && g >= 4.2 && d >= 3.5) {
        dimBuckets.easy_high_gpa.push({
          pick: basePick(`给分 ${g.toFixed(1)} · 作业轻松`),
          sortScore: (g * 1.2 + w + d * 0.6) * offeringWeight * jitter,
        });
      }

      // 硬核高质: 课程质量极高 (q>=4.2) 但作业多或难度硬核 (w<=2.7 || d<=2.7)
      if (q >= 4.2 && (w <= 2.7 || d <= 2.7)) {
        dimBuckets.hardcore.push({
          pick: basePick(`质量 ${q.toFixed(1)} · 硬核挑战`),
          sortScore: (q * 1.5 + (5 - Math.min(w, d)) * 0.6) * offeringWeight * jitter,
        });
      }

      // 冷门宝藏: 3~8 条评价但综合高分 (>=4.2)
      if (annealed.valid_comment_num >= 3 && annealed.valid_comment_num <= 8 && annealedAvg >= 4.2) {
        dimBuckets.hidden_gems.push({
          pick: basePick(`${annealed.valid_comment_num} 条评价 · ${annealedAvg.toFixed(1)} 分`),
          sortScore: annealedAvg * offeringWeight * jitter,
        });
      }
    }
  }

  // Hydrate polarizing author names in one small query
  const topPolarizing = polarizingCandidates
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, 4);

  const polarUserIds = new Set<number>();
  for (const p of topPolarizing) {
    if (!p.posRow.isAnonymous && p.posRow.userId != null) polarUserIds.add(p.posRow.userId);
    if (!p.negRow.isAnonymous && p.negRow.userId != null) polarUserIds.add(p.negRow.userId);
  }
  const polarUsers =
    polarUserIds.size > 0
      ? await db
          .select({ id: users.id, nickName: users.nickName, isAnonymous: users.isAnonymous })
          .from(users)
          .where(inArray(users.id, [...polarUserIds]))
      : [];
  const polarUserMap = new Map(polarUsers.map((u) => [u.id, u]));

  const polarizing: PolarizingCourseItem[] = topPolarizing.map((p) => ({
    course_id: p.course.id,
    course_code: p.course.code || "",
    course_name: p.course.name || "",
    institute: p.course.institute || "",
    comment_num: p.commentNum,
    avg_score: Math.round(p.avgScore * 10) / 10,
    score_stddev: Math.round(p.stddev * 100) / 100,
    is_recent_offering: p.isRecentOffering,
    positive: {
      comment_id: p.posRow.id,
      title: p.posRow.title || "",
      excerpt: makeExcerpt(p.posRow.content || p.posRow.title || "", 72),
      score: Math.round(avg4(p.posRow.scores) * 10) / 10,
      semester: p.posRow.semester ?? 0,
      author_name: authorLabel(
        p.posRow.userId != null ? polarUserMap.get(p.posRow.userId) : undefined,
        p.posRow.isAnonymous,
      ),
      like: p.posRow.like ?? 0,
    },
    critical: {
      comment_id: p.negRow.id,
      title: p.negRow.title || "",
      excerpt: makeExcerpt(p.negRow.content || p.negRow.title || "", 72),
      score: Math.round(avg4(p.negRow.scores) * 10) / 10,
      semester: p.negRow.semester ?? 0,
      author_name: authorLabel(
        p.negRow.userId != null ? polarUserMap.get(p.negRow.userId) : undefined,
        p.negRow.isAnonymous,
      ),
      like: p.negRow.like ?? 0,
    },
  }));

  // Sort trending shifts: biggest absolute delta first, with gentle seed tie-breaking
  const trending_shifts = trendingCandidates
    .sort((a, b) => {
      const aScore = Math.abs(a.delta) * (0.92 + seededUnit(a.course_id + 31, seed) * 0.16);
      const bScore = Math.abs(b.delta) * (0.92 + seededUnit(b.course_id + 31, seed) * 0.16);
      return bScore - aScore;
    })
    .slice(0, 4);

  // Mix 3 "first_review" + 3 "stale_update" courses needing attention
  const sortNeeds = (list: NeedsReviewCourseItem[]) =>
    list.sort((a, b) => {
      const aScore =
        ((a.student_count ?? 15) + a.comment_num * 3) *
        (0.85 + seededUnit(a.course_id + 71, seed) * 0.3);
      const bScore =
        ((b.student_count ?? 15) + b.comment_num * 3) *
        (0.85 + seededUnit(b.course_id + 71, seed) * 0.3);
      return bScore - aScore;
    });

  const topFirst = sortNeeds(needsFirstReview).slice(0, 3);
  const topStale = sortNeeds(needsStaleUpdate).slice(0, 3);
  const needs_reviews = [...topStale, ...topFirst].slice(0, 6);

  const dimension_picks: Record<DimensionPresetKey, DimensionCoursePick[]> = {
    high_quality: dimBuckets.high_quality
      .sort((a, b) => b.sortScore - a.sortScore)
      .slice(0, 4)
      .map((x) => x.pick),
    easy_high_gpa: dimBuckets.easy_high_gpa
      .sort((a, b) => b.sortScore - a.sortScore)
      .slice(0, 4)
      .map((x) => x.pick),
    hardcore: dimBuckets.hardcore
      .sort((a, b) => b.sortScore - a.sortScore)
      .slice(0, 4)
      .map((x) => x.pick),
    hidden_gems: dimBuckets.hidden_gems
      .sort((a, b) => b.sortScore - a.sortScore)
      .slice(0, 4)
      .map((x) => x.pick),
  };

  // Sample 24 random course IDs for instant client-side "手气不错"
  const random_course_ids = randomCoursePool
    .sort((a, b) => seededUnit(a + 101, seed) - seededUnit(b + 101, seed))
    .slice(0, 24);

  return {
    seed,
    pulse: {
      comments_30d: comments30d,
      replies_30d: replies30d,
      recent_offering_courses: recentOfferingCourseCount,
      total_comments: commentRows.length,
      latest_offering_semester: globalLatestOfferingSem,
    },
    featured,
    polarizing,
    trending_shifts,
    needs_reviews,
    dimension_picks,
    random_course_ids,
  };
}

/**
 * Fetch a ranked, paginated feed stream for `/feed`.
 */
export async function getFeedStream(
  viewerId: number,
  options: {
    tab?: FeedTab;
    page?: number;
    pageSize?: number;
    seed?: number;
    recentOnly?: boolean;
  } = {},
): Promise<FeedStreamData> {
  const tab: FeedTab = options.tab ?? "recommended";
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(30, Math.max(6, options.pageSize ?? 15));
  const seed = options.seed ?? 1;
  const recentOnly = Boolean(options.recentOnly);

  const nowMs = Date.now();
  const nowYear = timestampToDecimalYear(nowMs);
  const nowSec = Math.floor(nowMs / 1000);

  const [courseRows, commentRows, sectionRows, replyStats] = await Promise.all([
    db
      .select({ id: courses.id, latestSemester: courses.latestSemester })
      .from(courses)
      .where(isNull(courses.deletedAt)),
    db
      .select()
      .from(comments)
      .where(
        and(
          isNull(comments.deletedAt),
          eq(comments.isFold, false),
          eq(comments.isCovered, false),
        ),
      ),
    db
      .select({
        courseId: courseSections.courseId,
        semester: courseSections.semester,
      })
      .from(courseSections)
      .where(isNull(courseSections.deletedAt)),
    loadReplyMetaMap(),
  ]);

  const { replyMetaMap } = replyStats;

  const latestSemFromSections = new Map<number, { sem: string; yr: number }>();
  for (const s of sectionRows) {
    const yr = academicSemesterToDecimalYear(s.semester) ?? 0;
    const prev = latestSemFromSections.get(s.courseId);
    if (!prev || yr > prev.yr) {
      latestSemFromSections.set(s.courseId, { sem: s.semester, yr });
    }
  }

  const courseOfferingMap = new Map<
    number,
    { latestSemester: string | null; isRecent: boolean }
  >();
  for (const c of courseRows) {
    const latestSem = c.latestSemester || latestSemFromSections.get(c.id)?.sem || null;
    courseOfferingMap.set(c.id, {
      latestSemester: latestSem,
      isRecent: isRecentlyOffered(latestSem, nowMs),
    });
  }

  // Filter base pool
  let candidates = commentRows.filter((cm) => {
    if (cm.courseId == null || !courseOfferingMap.has(cm.courseId)) return false;
    if (recentOnly && !courseOfferingMap.get(cm.courseId)?.isRecent) return false;
    return true;
  });

  if (tab === "discussed") {
    candidates = candidates.filter((cm) => (replyMetaMap.get(cm.id)?.count ?? 0) > 0);
  } else if (tab === "longform") {
    candidates = candidates.filter(
      (cm) => stripMarkdown(cm.content ?? "").length >= 220,
    );
  }

  // Rank candidates according to tab
  let ranked: (typeof comments.$inferSelect)[];

  if (tab === "latest") {
    ranked = [...candidates].sort((a, b) => {
      const aSubstantive = isSubstantiveAuthorUpdate(a.createTime, a.updateTime);
      const bSubstantive = isSubstantiveAuthorUpdate(b.createTime, b.updateTime);
      const aTime = aSubstantive
        ? Math.max(a.createTime ?? 0, a.updateTime ?? 0)
        : (a.createTime ?? 0);
      const bTime = bSubstantive
        ? Math.max(b.createTime ?? 0, b.updateTime ?? 0)
        : (b.createTime ?? 0);
      return bTime - aTime;
    });
  } else if (tab === "discussed") {
    ranked = [...candidates].sort((a, b) => {
      const ra = replyMetaMap.get(a.id);
      const rb = replyMetaMap.get(b.id);
      const aAgeDays = Math.max(0, (nowSec - (ra?.latestTime ?? 0)) / 86400);
      const bAgeDays = Math.max(0, (nowSec - (rb?.latestTime ?? 0)) / 86400);
      const aScore = Math.log1p(ra?.count ?? 0) * 3.0 / Math.pow(1 + aAgeDays / 30, 0.85);
      const bScore = Math.log1p(rb?.count ?? 0) * 3.0 / Math.pow(1 + bAgeDays / 30, 0.85);
      return bScore - aScore;
    });
  } else if (tab === "longform") {
    ranked = [...candidates]
      .map((cm) => {
        const cleanLen = stripMarkdown(cm.content ?? "").length;
        const netLikes = Math.max(0, (cm.like ?? 0) - (cm.dislike ?? 0));
        const replyCount = replyMetaMap.get(cm.id)?.count ?? 0;
        const isRecentOffering = courseOfferingMap.get(cm.courseId!)?.isRecent ?? false;
        const effectiveYear = getEffectiveCommentYear(cm.semester, cm.createTime, nowYear);
        const ageYears = Math.max(0, nowYear - effectiveYear);
        // Gentle decay so timeless detailed guides stay surfaced, boosted if offered recently
        const score =
          (Math.log1p(cleanLen / 100) * 2.2 +
            Math.log1p(netLikes) * 2.4 +
            Math.log1p(replyCount) * 1.1 +
            ((cm.reward ?? 0) > 0 ? 1.5 : 0)) *
          (isRecentOffering ? 1.35 : 0.85) *
          (1 / Math.pow(1 + ageYears * 0.25, 0.5)) *
          (0.92 + seededUnit(cm.id + 13, seed) * 0.16);
        return { cm, score };
      })
      .sort((a, b) => b.score - a.score)
      .map((x) => x.cm);
  } else {
    // `recommended`: annealed quality + recent-offering boost + course diversity pass
    const scored = candidates
      .map((cm) => {
        const isRecentOffering = courseOfferingMap.get(cm.courseId!)?.isRecent ?? false;
        const effectiveYear = getEffectiveCommentYear(cm.semester, cm.createTime, nowYear);
        const cleanLen = stripMarkdown(cm.content ?? "").length;
        const replyCount = replyMetaMap.get(cm.id)?.count ?? 0;
        const substantiveUpdate = isSubstantiveAuthorUpdate(cm.createTime, cm.updateTime);
        const isRecentAuthorUpdate =
          substantiveUpdate &&
          nowSec - (cm.updateTime ?? 0) <= RECENT_UPDATE_WINDOW_SEC;

        const baseScore = computeFeedRankScore({
          id: cm.id,
          like: cm.like ?? 0,
          dislike: cm.dislike ?? 0,
          contentLen: cleanLen,
          replyCount,
          reward: cm.reward ?? 0,
          effectiveYear,
          nowYear,
          isRecentOffering,
          isRecentAuthorUpdate,
          seed,
        });
        return { cm, baseScore };
      })
      .sort((a, b) => b.baseScore - a.baseScore);

    // Light diversity penalty: discourage stacking multiple reviews from the same course at the top
    const courseSeenCount = new Map<number, number>();
    const diversified = scored.map((entry) => {
      const cid = entry.cm.courseId!;
      const prevCount = courseSeenCount.get(cid) ?? 0;
      courseSeenCount.set(cid, prevCount + 1);
      const diversityFactor = 1 / (1 + prevCount * 0.65);
      return { cm: entry.cm, finalScore: entry.baseScore * diversityFactor };
    });

    ranked = diversified
      .sort((a, b) => b.finalScore - a.finalScore)
      .map((x) => x.cm);
  }

  const total = ranked.length;
  const start = (page - 1) * pageSize;
  const pageRows = ranked.slice(start, start + pageSize);

  const items = await enrichCommentsToFeedItems(
    pageRows,
    viewerId,
    courseOfferingMap,
    replyMetaMap,
    nowMs,
  );

  return {
    tab,
    page,
    page_size: pageSize,
    total,
    has_more: start + pageRows.length < total,
    items,
  };
}
