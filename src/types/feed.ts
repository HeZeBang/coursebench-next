import type { Comment } from "./comment";
import type { ScoreTrend } from "@/utils/annealedScore";

export type FeedTab = "recommended" | "latest" | "discussed" | "longform";

export type FeedFreshnessTag =
  | "recent_semester"
  | "author_updated"
  | "classic_gem"
  | "historical";

export interface FeedReplyPreview {
  id: number;
  content: string;
  author_name: string;
  post_time: number;
  like: number;
}

export interface FeedCommentItem extends Comment {
  reply_count: number;
  latest_reply_time: number | null;
  top_reply: FeedReplyPreview | null;
  freshness_tag: FeedFreshnessTag;
  is_recent_offering: boolean;
  latest_offering_semester: string | null;
  is_author_updated: boolean;
}

export interface FeedPulse {
  comments_30d: number;
  replies_30d: number;
  recent_offering_courses: number;
  total_comments: number;
  latest_offering_semester: string | null;
}

export interface PolarizingExcerpt {
  comment_id: number;
  title: string;
  excerpt: string;
  score: number;
  semester: number;
  author_name: string;
  like: number;
}

export interface PolarizingCourseItem {
  course_id: number;
  course_code: string;
  course_name: string;
  institute: string;
  comment_num: number;
  avg_score: number;
  score_stddev: number;
  is_recent_offering: boolean;
  positive: PolarizingExcerpt;
  critical: PolarizingExcerpt;
}

export interface TrendingShiftCourseItem {
  course_id: number;
  course_code: string;
  course_name: string;
  institute: string;
  latest_semester: string | null;
  comment_num: number;
  recent_comment_num: number;
  raw_avg: number;
  recent_avg: number;
  annealed_avg: number;
  delta: number;
  trend: Exclude<ScoreTrend, null | "stable">;
}

export interface NeedsReviewCourseItem {
  course_id: number;
  course_code: string;
  course_name: string;
  institute: string;
  latest_semester: string | null;
  credit: number;
  student_count: number | null;
  comment_num: number;
  latest_comment_semester: number | null;
  reason: "first_review" | "stale_update";
}

export type DimensionPresetKey =
  | "high_quality"
  | "easy_high_gpa"
  | "hardcore"
  | "hidden_gems";

export interface DimensionCoursePick {
  course_id: number;
  course_code: string;
  course_name: string;
  institute: string;
  credit: number;
  score: number[];
  avg_score: number;
  comment_num: number;
  latest_semester: string | null;
  highlight_label: string;
}

export interface FeedOverviewData {
  seed: number;
  pulse: FeedPulse;
  featured: FeedCommentItem[];
  polarizing: PolarizingCourseItem[];
  trending_shifts: TrendingShiftCourseItem[];
  needs_reviews: NeedsReviewCourseItem[];
  dimension_picks: Record<DimensionPresetKey, DimensionCoursePick[]>;
  random_course_ids: number[];
}

export interface FeedStreamData {
  tab: FeedTab;
  page: number;
  page_size: number;
  total: number;
  has_more: boolean;
  items: FeedCommentItem[];
}
