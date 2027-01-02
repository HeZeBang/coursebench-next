"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Collapse from "@mui/material/Collapse";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import RefreshIcon from "@mui/icons-material/Refresh";
import CasinoIcon from "@mui/icons-material/Casino";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import FilterListIcon from "@mui/icons-material/FilterList";
import ThumbUpOutlinedIcon from "@mui/icons-material/ThumbUpOutlined";
import ChatBubbleOutlinedIcon from "@mui/icons-material/ChatBubbleOutlined";
import useSWR from "swr";
import useSWRInfinite from "swr/infinite";

import { fetcher } from "@/lib/fetcher";
import { getInstituteColor } from "@/constants";
import { averageScore, getUserDisplayName, semesterToReadable } from "@/utils";
import type {
  ApiResponse,
  Course,
  DimensionPresetKey,
  FeedFreshnessTag,
  FeedOverviewData,
  FeedStreamData,
  FeedTab,
} from "@/types";
import EmptyState from "@/components/layout/EmptyState";
import { UserCommentCard } from "@/components/user";
import type { UserCommentCardBadge } from "@/components/user/UserCommentCard";
import FeedQuickSearch from "@/components/feed/FeedQuickSearch";

const FRESHNESS_BADGE_MAP: Record<FeedFreshnessTag, UserCommentCardBadge> = {
  recent_semester: { label: "近期实测", color: "success" },
  author_updated: { label: "追评更新", color: "info" },
  classic_gem: { label: "历年神评 · 近期在开", color: "warning" },
  historical: { label: "历史参考", color: "default" },
};

interface FeedPageClientProps {
  initialOverview: FeedOverviewData;
  initialStream: FeedStreamData;
  initialCourses: Course[];
  initialRecentOnly: boolean;
}

type SpotlightTab = "featured" | "polarizing" | "shifts";

const STREAM_TABS: { value: FeedTab; label: string }[] = [
  { value: "recommended", label: "精选推荐" },
  { value: "latest", label: "最新评价" },
  { value: "discussed", label: "正在热议" },
  { value: "longform", label: "深度长评" },
];

const DIMENSION_TABS: { key: DimensionPresetKey; label: string }[] = [
  { key: "high_quality", label: "高质好课" },
  { key: "easy_high_gpa", label: "轻松高绩" },
  { key: "hardcore", label: "硬核挑战" },
  { key: "hidden_gems", label: "冷门宝藏" },
];

function stripExcerpt(text: string, maxLen = 84): string {
  const clean = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen).trim()}…` : clean;
}

function FeedSkeletonCard() {
  return (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <Box sx={{ display: "flex", gap: 1.25, alignItems: "center", mb: 1.5 }}>
          <Skeleton variant="rounded" width={38} height={38} />
          <Box sx={{ flex: 1 }}>
            <Skeleton variant="text" width="42%" height={22} />
            <Skeleton variant="text" width="28%" height={16} />
          </Box>
        </Box>
        <Skeleton variant="text" width="60%" height={26} sx={{ mb: 0.75 }} />
        <Skeleton variant="text" width="100%" />
        <Skeleton variant="text" width="92%" />
        <Skeleton variant="text" width="70%" />
      </CardContent>
    </Card>
  );
}

export default function FeedPageClient({
  initialOverview,
  initialStream,
  initialCourses,
  initialRecentOnly,
}: FeedPageClientProps) {
  const router = useRouter();

  // Separate seeds so refreshing Spotlight never wipes the user's loaded stream scroll
  const [spotlightSeed, setSpotlightSeed] = useState(initialOverview.seed);
  const [streamSeed, setStreamSeed] = useState(initialOverview.seed);

  const [spotlightTab, setSpotlightTab] = useState<SpotlightTab>("featured");
  const [spotlightOpen, setSpotlightOpen] = useState(true);

  const [tab, setTab] = useState<FeedTab>(initialStream.tab);
  const [recentOnly, setRecentOnly] = useState(initialRecentOnly);
  const [dimPreset, setDimPreset] = useState<DimensionPresetKey>("high_quality");

  // Sync tab & recentOnly to URL query params so Browser Back restores state
  const updateUrlParams = (nextTab: FeedTab, nextRecentOnly: boolean) => {
    const params = new URLSearchParams();
    if (nextTab !== "recommended") params.set("tab", nextTab);
    if (nextRecentOnly) params.set("recentOnly", "1");
    const qs = params.toString();
    const nextUrl = qs ? `/feed?${qs}` : "/feed";
    window.history.replaceState(null, "", nextUrl);
  };

  const handleTabChange = (nextTab: FeedTab) => {
    setTab(nextTab);
    updateUrlParams(nextTab, recentOnly);
  };

  const handleToggleRecentOnly = () => {
    const next = !recentOnly;
    setRecentOnly(next);
    updateUrlParams(tab, next);
  };

  const { data: overviewRes, isValidating: overviewRefreshing } = useSWR<
    ApiResponse<FeedOverviewData>
  >(`/v1/feed/overview?seed=${spotlightSeed}`, fetcher, {
    fallbackData:
      spotlightSeed === initialOverview.seed
        ? { error: false, data: initialOverview }
        : undefined,
    keepPreviousData: true,
    revalidateOnFocus: false,
  });

  const overview = overviewRes?.data ?? initialOverview;

  const isInitialStreamKey =
    tab === initialStream.tab &&
    streamSeed === initialOverview.seed &&
    recentOnly === initialRecentOnly;

  const streamResult = useSWRInfinite<ApiResponse<FeedStreamData>>(
    (pageIndex, previousPageData) => {
      if (pageIndex > 0 && previousPageData && !previousPageData.data?.has_more) {
        return null;
      }
      return `/v1/feed/stream?tab=${tab}&page=${pageIndex + 1}&seed=${streamSeed}&recentOnly=${recentOnly ? 1 : 0}`;
    },
    fetcher,
    {
      fallbackData: isInitialStreamKey
        ? [{ error: false, data: initialStream }]
        : undefined,
      revalidateFirstPage: false,
      revalidateOnFocus: false,
    },
  );

  const { size, setSize } = streamResult;
  const streamItems =
    streamResult.data?.flatMap((p) => p.data?.items ?? []) ?? [];
  const lastPage = streamResult.data?.[streamResult.data.length - 1]?.data;
  const hasMore = lastPage ? lastPage.has_more : false;
  const isLoadingInitial =
    streamResult.isLoading && streamItems.length === 0;
  const isLoadingMore =
    size > 0 &&
    streamResult.data !== undefined &&
    typeof streamResult.data[size - 1] === "undefined";

  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasMore && !isLoadingMore && !isLoadingInitial) {
          setSize(size + 1);
        }
      },
      { rootMargin: "800px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, isLoadingInitial, setSize, size]);

  const handleRandomCourse = () => {
    const pool = overview.random_course_ids;
    if (!pool || pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    router.push(`/course/${pick}`);
  };

  const activeDimPicks = overview.dimension_picks[dimPreset] ?? [];

  const hasPolarizing = overview.polarizing.length > 0;
  const hasShifts = overview.trending_shifts.length > 0;

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      {/* Clean MD2 Header Row: title + experimental badge + inline instant search */}
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          alignItems: { xs: "stretch", md: "center" },
          justifyContent: "space-between",
          gap: 2,
          mb: 3,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>
          <Typography variant="h5" sx={{ fontWeight: 600 }}>
            发现
          </Typography>
          <Tooltip title="实验性发现流：基于时间退火评分与近期开课数据聚合；原课程目录仍保留在「全部课程」">
            <Chip
              label="实验"
              size="small"
              color="primary"
              variant="outlined"
              sx={{ height: 22, fontSize: "0.72rem" }}
            />
          </Tooltip>
        </Box>

        <Box sx={{ flex: 1, maxWidth: { md: 520 } }}>
          <FeedQuickSearch courses={initialCourses} />
        </Box>
      </Box>

      {/* Main 2-column MD2 layout right above the fold (matching HomeClient) */}
      <Grid container spacing={3} sx={{ alignItems: "flex-start" }}>
        {/* Left column (md=8): Compact Tabbed Spotlight + Main Feed Stream */}
        <Grid size={{ xs: 12, md: 8 }}>
          {/* 1. Compact Unified MD2 Spotlight Card */}
          <Card sx={{ mb: 2.5, overflow: "hidden" }}>
            <Box
              sx={{
                px: 1.5,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                borderBottom: spotlightOpen ? 1 : 0,
                borderColor: "divider",
              }}
            >
              <Tabs
                value={spotlightTab}
                onChange={(_, v: SpotlightTab) => {
                  setSpotlightTab(v);
                  if (!spotlightOpen) setSpotlightOpen(true);
                }}
                variant="scrollable"
                scrollButtons="auto"
              >
                <Tab value="featured" label="近期精选" sx={{ minHeight: 44 }} />
                {hasPolarizing && (
                  <Tab
                    value="polarizing"
                    label={`褒贬不一 (${overview.polarizing.length})`}
                    sx={{ minHeight: 44 }}
                  />
                )}
                {hasShifts && (
                  <Tab
                    value="shifts"
                    label={`口碑变化 (${overview.trending_shifts.length})`}
                    sx={{ minHeight: 44 }}
                  />
                )}
              </Tabs>

              <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                <Tooltip title="换一批推荐">
                  <IconButton
                    size="small"
                    onClick={() => setSpotlightSeed((s) => s + 1)}
                    disabled={overviewRefreshing}
                    aria-label="换一批推荐"
                  >
                    <RefreshIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={spotlightOpen ? "收起精选区" : "展开精选区"}>
                  <IconButton
                    size="small"
                    onClick={() => setSpotlightOpen((v) => !v)}
                    aria-label={spotlightOpen ? "收起精选区" : "展开精选区"}
                  >
                    {spotlightOpen ? (
                      <ExpandLessIcon fontSize="small" />
                    ) : (
                      <ExpandMoreIcon fontSize="small" />
                    )}
                  </IconButton>
                </Tooltip>
              </Stack>
            </Box>

            {overviewRefreshing && <LinearProgress sx={{ height: 2 }} />}

            <Collapse in={spotlightOpen}>
              {/* Spotlight Tab A: Featured Recent-Offering Reviews */}
              {spotlightTab === "featured" && (
                <List disablePadding>
                  {overview.featured.map((item, idx) => {
                    const color = getInstituteColor(item.course.institute);
                    const avg = averageScore(item.score);
                    return (
                      <Box key={item.id}>
                        {idx > 0 && <Divider />}
                        <ListItemButton
                          component={Link}
                          href={`/course/${item.course.id}#comment-${item.id}`}
                          sx={{ py: 1.5, px: 2, alignItems: "flex-start" }}
                        >
                          <Box sx={{ width: "100%", minWidth: 0 }}>
                            <Box
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 1,
                                mb: 0.5,
                              }}
                            >
                              <Box
                                sx={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 0.75,
                                  minWidth: 0,
                                }}
                              >
                                <Chip
                                  label={item.course.code}
                                  size="small"
                                  sx={{
                                    bgcolor: color,
                                    color: "#fff",
                                    fontSize: "0.68rem",
                                    height: 18,
                                    borderRadius: 0.75,
                                    flexShrink: 0,
                                  }}
                                />
                                <Typography
                                  variant="body2"
                                  sx={{ fontWeight: 600 }}
                                  noWrap
                                >
                                  {item.course.name}
                                </Typography>
                                {item.freshness_tag === "classic_gem" && (
                                  <Typography
                                    variant="caption"
                                    color="warning.dark"
                                    sx={{ fontWeight: 600, flexShrink: 0 }}
                                  >
                                    · 历年神评
                                  </Typography>
                                )}
                              </Box>

                              <Typography
                                variant="caption"
                                color="text.secondary"
                                sx={{ fontWeight: 600, flexShrink: 0 }}
                              >
                                {avg.toFixed(1)} / 5
                              </Typography>
                            </Box>

                            <Typography
                              variant="subtitle2"
                              sx={{ fontWeight: 600, mb: 0.25 }}
                              noWrap
                            >
                              {item.title || item.course.name}
                            </Typography>
                            <Typography
                              variant="body2"
                              color="text.secondary"
                              sx={{
                                display: "-webkit-box",
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: "vertical",
                                overflow: "hidden",
                              }}
                            >
                              {stripExcerpt(item.content, 110)}
                            </Typography>

                            <Stack
                              direction="row"
                              spacing={1.5}
                              sx={{ mt: 0.75, alignItems: "center" }}
                            >
                              <Typography variant="caption" color="text.secondary">
                                {item.semester
                                  ? `${semesterToReadable(item.semester)} · `
                                  : ""}
                                {getUserDisplayName(item.user, item.is_anonymous)}
                              </Typography>
                              <Box
                                sx={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 0.4,
                                  color: "text.secondary",
                                }}
                              >
                                <ThumbUpOutlinedIcon sx={{ fontSize: 13 }} />
                                <Typography variant="caption">{item.like}</Typography>
                              </Box>
                              {item.reply_count > 0 && (
                                <Box
                                  sx={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 0.4,
                                    color: "text.secondary",
                                  }}
                                >
                                  <ChatBubbleOutlinedIcon sx={{ fontSize: 13 }} />
                                  <Typography variant="caption">
                                    {item.reply_count}
                                  </Typography>
                                </Box>
                              )}
                            </Stack>
                          </Box>
                        </ListItemButton>
                      </Box>
                    );
                  })}
                </List>
              )}

              {/* Spotlight Tab B: Polarizing Courses (positive vs critical, flat MD2 rows) */}
              {spotlightTab === "polarizing" && (
                <List disablePadding>
                  {overview.polarizing.map((course, idx) => {
                    const instColor = getInstituteColor(course.institute);
                    return (
                      <Box key={course.course_id}>
                        {idx > 0 && <Divider />}
                        <Box sx={{ px: 2, py: 1.5 }}>
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 1,
                              mb: 1,
                            }}
                          >
                            <Box
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 0.75,
                                minWidth: 0,
                              }}
                            >
                              <Chip
                                label={course.course_code}
                                size="small"
                                sx={{
                                  bgcolor: instColor,
                                  color: "#fff",
                                  fontSize: "0.68rem",
                                  height: 18,
                                  borderRadius: 0.75,
                                }}
                              />
                              <Typography
                                component={Link}
                                href={`/course/${course.course_id}`}
                                variant="subtitle2"
                                sx={{
                                  fontWeight: 600,
                                  color: "text.primary",
                                  textDecoration: "none",
                                  "&:hover": { color: "primary.main" },
                                }}
                                noWrap
                              >
                                {course.course_name}
                              </Typography>
                            </Box>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ flexShrink: 0 }}
                            >
                              {course.comment_num} 评 · 均分 {course.avg_score.toFixed(1)}
                            </Typography>
                          </Box>

                          <Grid container spacing={1.5}>
                            <Grid size={{ xs: 12, sm: 6 }}>
                              <Box
                                component={Link}
                                href={`/course/${course.course_id}#comment-${course.positive.comment_id}`}
                                sx={{
                                  display: "block",
                                  pl: 1.25,
                                  py: 0.25,
                                  borderLeft: 3,
                                  borderColor: "success.main",
                                  textDecoration: "none",
                                  color: "inherit",
                                  "&:hover": { bgcolor: "action.hover" },
                                  borderRadius: "0 4px 4px 0",
                                }}
                              >
                                <Typography
                                  variant="caption"
                                  color="success.main"
                                  sx={{ fontWeight: 600, display: "block" }}
                                >
                                  好评 · {course.positive.score.toFixed(1)} 分
                                </Typography>
                                <Typography
                                  variant="body2"
                                  color="text.secondary"
                                  sx={{
                                    display: "-webkit-box",
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: "vertical",
                                    overflow: "hidden",
                                  }}
                                >
                                  “{course.positive.excerpt}”
                                </Typography>
                              </Box>
                            </Grid>

                            <Grid size={{ xs: 12, sm: 6 }}>
                              <Box
                                component={Link}
                                href={`/course/${course.course_id}#comment-${course.critical.comment_id}`}
                                sx={{
                                  display: "block",
                                  pl: 1.25,
                                  py: 0.25,
                                  borderLeft: 3,
                                  borderColor: "warning.main",
                                  textDecoration: "none",
                                  color: "inherit",
                                  "&:hover": { bgcolor: "action.hover" },
                                  borderRadius: "0 4px 4px 0",
                                }}
                              >
                                <Typography
                                  variant="caption"
                                  color="warning.dark"
                                  sx={{ fontWeight: 600, display: "block" }}
                                >
                                  槽点 · {course.critical.score.toFixed(1)} 分
                                </Typography>
                                <Typography
                                  variant="body2"
                                  color="text.secondary"
                                  sx={{
                                    display: "-webkit-box",
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: "vertical",
                                    overflow: "hidden",
                                  }}
                                >
                                  “{course.critical.excerpt}”
                                </Typography>
                              </Box>
                            </Grid>
                          </Grid>
                        </Box>
                      </Box>
                    );
                  })}
                </List>
              )}

              {/* Spotlight Tab C: Score Shifts (annealing trend insights) */}
              {spotlightTab === "shifts" && (
                <List disablePadding>
                  {overview.trending_shifts.map((item, idx) => {
                    const isRising = item.trend === "rising";
                    const instColor = getInstituteColor(item.institute);
                    return (
                      <Box key={item.course_id}>
                        {idx > 0 && <Divider />}
                        <ListItemButton
                          component={Link}
                          href={`/course/${item.course_id}`}
                          sx={{ py: 1.25, px: 2 }}
                        >
                          <Box
                            sx={{
                              width: "100%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 1.5,
                            }}
                          >
                            <Box sx={{ minWidth: 0 }}>
                              <Box
                                sx={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 0.75,
                                }}
                              >
                                <Chip
                                  label={item.course_code}
                                  size="small"
                                  sx={{
                                    bgcolor: instColor,
                                    color: "#fff",
                                    fontSize: "0.68rem",
                                    height: 18,
                                    borderRadius: 0.75,
                                  }}
                                />
                                <Typography
                                  variant="subtitle2"
                                  sx={{ fontWeight: 600 }}
                                  noWrap
                                >
                                  {item.course_name}
                                </Typography>
                              </Box>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                sx={{ display: "block", mt: 0.25 }}
                              >
                                历史均分 {item.raw_avg.toFixed(1)} → 近 2 年{" "}
                                {item.recent_avg.toFixed(1)}（{item.recent_comment_num} 条近评）
                              </Typography>
                            </Box>

                            <Chip
                              size="small"
                              icon={
                                isRising ? (
                                  <TrendingUpIcon sx={{ fontSize: 15 }} />
                                ) : (
                                  <TrendingDownIcon sx={{ fontSize: 15 }} />
                                )
                              }
                              label={`${isRising ? "+" : ""}${item.delta.toFixed(1)}`}
                              color={isRising ? "success" : "warning"}
                              variant="outlined"
                              sx={{ height: 24, fontWeight: 600, flexShrink: 0 }}
                            />
                          </Box>
                        </ListItemButton>
                      </Box>
                    );
                  })}
                </List>
              )}
            </Collapse>
          </Card>

          {/* 2. Main Feed Stream Tab Bar (MD2 Card elevation=1) */}
          <Card sx={{ mb: 2 }}>
            <Box
              sx={{
                px: 1.5,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 1,
              }}
            >
              <Tabs
                value={tab}
                onChange={(_, next: FeedTab) => handleTabChange(next)}
                variant="scrollable"
                scrollButtons="auto"
              >
                {STREAM_TABS.map((t) => (
                  <Tab
                    key={t.value}
                    value={t.value}
                    label={t.label}
                    sx={{ minHeight: 46 }}
                  />
                ))}
              </Tabs>

              <Stack
                direction="row"
                spacing={0.75}
                sx={{ alignItems: "center", py: 0.5 }}
              >
                <Chip
                  icon={<FilterListIcon sx={{ fontSize: 15 }} />}
                  label="仅看近期开课"
                  size="small"
                  clickable
                  color={recentOnly ? "primary" : "default"}
                  variant={recentOnly ? "filled" : "outlined"}
                  onClick={handleToggleRecentOnly}
                />
                {tab === "recommended" && (
                  <Tooltip title="刷新推荐流排序">
                    <IconButton
                      size="small"
                      onClick={() => setStreamSeed((s) => s + 1)}
                      aria-label="刷新推荐流排序"
                    >
                      <RefreshIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                )}
              </Stack>
            </Box>
          </Card>

          {/* Stream list with MD2 Skeleton transition */}
          {isLoadingInitial ? (
            <>
              <FeedSkeletonCard />
              <FeedSkeletonCard />
              <FeedSkeletonCard />
            </>
          ) : streamItems.length === 0 ? (
            <EmptyState
              message={
                recentOnly
                  ? "该分类下暂无近期开课的评价，关闭「仅看近期开课」可查看全部历史评价"
                  : "暂无符合条件的评价"
              }
            />
          ) : (
            <>
              {streamItems.map((item) => (
                <UserCommentCard
                  key={`${tab}-${recentOnly}-${item.id}`}
                  comment={item}
                  badge={FRESHNESS_BADGE_MAP[item.freshness_tag]}
                  showScores
                  expandable
                  enableInteractions
                  replyCountHint={item.reply_count}
                />
              ))}

              {isLoadingMore && (
                <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
                  <CircularProgress size={24} />
                </Box>
              )}

              {hasMore && <div ref={sentinelRef} style={{ height: 1 }} />}

              {!hasMore && (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ textAlign: "center", py: 3 }}
                >
                  已加载全部 {streamItems.length} 条评价
                </Typography>
              )}
            </>
          )}
        </Grid>

        {/* Right column (md=4): One cohesive MD2 Sidebar Card (matching HomeClient) */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ position: { md: "sticky" }, top: { md: "88px" } }}>
            {/* Section 1: Community Pulse + Random Explore */}
            <CardContent sx={{ pb: 2 }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  mb: 1.5,
                }}
              >
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                  社区动态
                </Typography>
                {overview.pulse.latest_offering_semester && (
                  <Typography variant="caption" color="text.secondary">
                    最新 {overview.pulse.latest_offering_semester}
                  </Typography>
                )}
              </Box>

              <Grid container spacing={1} sx={{ textAlign: "center", mb: 2 }}>
                <Grid size={{ xs: 4 }}>
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {overview.pulse.comments_30d}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    近30天新评
                  </Typography>
                </Grid>
                <Grid size={{ xs: 4 }}>
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {overview.pulse.replies_30d}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    近30天讨论
                  </Typography>
                </Grid>
                <Grid size={{ xs: 4 }}>
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {overview.pulse.recent_offering_courses}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    近期开课
                  </Typography>
                </Grid>
              </Grid>

              <Stack direction="row" spacing={1}>
                <Button
                  fullWidth
                  size="small"
                  variant="outlined"
                  startIcon={<CasinoIcon />}
                  onClick={handleRandomCourse}
                  disabled={overview.random_course_ids.length === 0}
                >
                  随机逛课
                </Button>
                <Button
                  fullWidth
                  size="small"
                  variant="text"
                  component={Link}
                  href="/"
                >
                  全部课程
                </Button>
              </Stack>
            </CardContent>

            <Divider />

            {/* Section 2: Courses Needing Fresh Reviews / Stale Updates */}
            {overview.needs_reviews.length > 0 && (
              <>
                <CardContent sx={{ pb: 0.5 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    急需新鲜评价
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    近期在开但缺首评或长期未更新的热门课
                  </Typography>
                </CardContent>
                <List dense sx={{ pt: 0.5, pb: 1 }}>
                  {overview.needs_reviews.map((course) => (
                    <ListItem
                      key={course.course_id}
                      disablePadding
                      secondaryAction={
                        <Tooltip title="去写评价刷新评分">
                          <IconButton
                            component={Link}
                            href={`/course/${course.course_id}?write=1`}
                            edge="end"
                            size="small"
                            color="primary"
                            aria-label={`为 ${course.course_name} 写评价`}
                          >
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      }
                    >
                      <ListItemButton
                        component={Link}
                        href={`/course/${course.course_id}`}
                        sx={{ pr: 6 }}
                      >
                        <ListItemText
                          primary={
                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                              <Typography
                                variant="caption"
                                color={
                                  course.reason === "first_review"
                                    ? "primary.main"
                                    : "warning.dark"
                                }
                                sx={{ fontWeight: 600, flexShrink: 0 }}
                              >
                                {course.reason === "first_review" ? "缺首评" : "待刷新"}
                              </Typography>
                              <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>
                                {course.course_name}
                              </Typography>
                            </Box>
                          }
                          secondary={
                            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                              {course.course_code}
                              {course.student_count ? ` · ${course.student_count} 人` : ""}
                              {course.reason === "stale_update" &&
                              course.latest_comment_semester
                                ? ` · 上次 ${semesterToReadable(course.latest_comment_semester)}`
                                : ` · ${course.comment_num} 评`}
                            </Typography>
                          }
                        />
                      </ListItemButton>
                    </ListItem>
                  ))}
                </List>
                <Divider />
              </>
            )}

            {/* Section 3: Four-Dimension Quick Explore */}
            <CardContent sx={{ pb: 0.5 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                按维度淘课
              </Typography>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                {DIMENSION_TABS.map((d) => (
                  <Chip
                    key={d.key}
                    label={d.label}
                    size="small"
                    clickable
                    color={dimPreset === d.key ? "primary" : "default"}
                    variant={dimPreset === d.key ? "filled" : "outlined"}
                    onClick={() => setDimPreset(d.key)}
                  />
                ))}
              </Box>
            </CardContent>

            {activeDimPicks.length === 0 ? (
              <CardContent sx={{ pt: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  暂无匹配的推荐课程
                </Typography>
              </CardContent>
            ) : (
              <List dense sx={{ pt: 0.5, pb: 1 }}>
                {activeDimPicks.map((c) => {
                  const instColor = getInstituteColor(c.institute);
                  return (
                    <ListItemButton
                      key={c.course_id}
                      component={Link}
                      href={`/course/${c.course_id}`}
                    >
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          bgcolor: instColor,
                          mr: 1.25,
                          flexShrink: 0,
                        }}
                      />
                      <ListItemText
                        primary={
                          <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>
                            {c.course_name}
                          </Typography>
                        }
                        secondary={
                          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                            {c.course_code} · {c.highlight_label}
                          </Typography>
                        }
                      />
                      <Typography
                        variant="body2"
                        color="primary"
                        sx={{ fontWeight: 700, ml: 1, flexShrink: 0 }}
                      >
                        {c.avg_score.toFixed(1)}
                      </Typography>
                    </ListItemButton>
                  );
                })}
              </List>
            )}
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
}
