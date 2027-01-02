"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import { alpha } from "@mui/material/styles";
import ScienceIcon from "@mui/icons-material/Science";
import RefreshIcon from "@mui/icons-material/Refresh";
import CasinoIcon from "@mui/icons-material/Casino";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import EditNoteIcon from "@mui/icons-material/EditNote";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import ThumbUpOutlinedIcon from "@mui/icons-material/ThumbUpOutlined";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import useSWR from "swr";
import useSWRInfinite from "swr/infinite";

import { fetcher } from "@/lib/fetcher";
import { getInstituteColor } from "@/constants";
import { averageScore, getUserDisplayName, semesterToReadable } from "@/utils";
import type {
  ApiResponse,
  Course,
  DimensionPresetKey,
  FeedOverviewData,
  FeedStreamData,
  FeedTab,
} from "@/types";
import EmptyState from "@/components/layout/EmptyState";
import FeedCommentCard from "@/components/feed/FeedCommentCard";
import FeedQuickSearch from "@/components/feed/FeedQuickSearch";

interface FeedPageClientProps {
  initialOverview: FeedOverviewData;
  initialStream: FeedStreamData;
  initialCourses: Course[];
}

const STREAM_TABS: { value: FeedTab; label: string; hint: string }[] = [
  { value: "recommended", label: "精选推荐", hint: "近期开课优先 + 时间退火质量排序" },
  { value: "latest", label: "最新评价", hint: "新发布与作者近期追评" },
  { value: "discussed", label: "正在热议", hint: "最近有新回复的活跃讨论" },
  { value: "longform", label: "深度长评", hint: "高信息密度长文攻略" },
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

export default function FeedPageClient({
  initialOverview,
  initialStream,
  initialCourses,
}: FeedPageClientProps) {
  const router = useRouter();
  const [seed, setSeed] = useState(initialOverview.seed);
  const [tab, setTab] = useState<FeedTab>(initialStream.tab);
  const [recentOnly, setRecentOnly] = useState(false);
  const [dimPreset, setDimPreset] = useState<DimensionPresetKey>("high_quality");

  const { data: overviewRes, isValidating: overviewRefreshing } = useSWR<
    ApiResponse<FeedOverviewData>
  >(`/v1/feed/overview?seed=${seed}`, fetcher, {
    fallbackData:
      seed === initialOverview.seed
        ? { error: false, data: initialOverview }
        : undefined,
    keepPreviousData: true,
    revalidateOnFocus: false,
  });

  const overview = overviewRes?.data ?? initialOverview;

  const isInitialStreamKey =
    tab === initialStream.tab && seed === initialOverview.seed && !recentOnly;

  const streamResult = useSWRInfinite<ApiResponse<FeedStreamData>>(
    (pageIndex, previousPageData) => {
      if (pageIndex > 0 && previousPageData && !previousPageData.data?.has_more) {
        return null;
      }
      return `/v1/feed/stream?tab=${tab}&page=${pageIndex + 1}&seed=${seed}&recentOnly=${recentOnly ? 1 : 0}`;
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

  const handleShuffle = () => {
    setSeed((prev) => prev + 1);
  };

  const handleRandomCourse = () => {
    const pool = overview.random_course_ids;
    if (!pool || pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    router.push(`/course/${pick}`);
  };

  const activeDimPicks = overview.dimension_picks[dimPreset] ?? [];
  const currentTabHint = STREAM_TABS.find((t) => t.value === tab)?.hint ?? "";

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      {/* Experimental header bar */}
      <Alert
        severity="info"
        icon={<ScienceIcon />}
        sx={{ mb: 2.5, alignItems: "center" }}
        action={
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Button
              size="small"
              color="inherit"
              startIcon={<RefreshIcon />}
              onClick={handleShuffle}
              disabled={overviewRefreshing}
            >
              换一批
            </Button>
            <Button
              component={Link}
              href="/"
              size="small"
              variant="outlined"
              color="inherit"
            >
              全部课程
            </Button>
          </Stack>
        }
      >
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          发现流（实验性功能）
        </Typography>
        <Typography variant="caption" sx={{ display: "block" }}>
          基于时间退火评分与近期开课数据，把高质量评价、活跃讨论与口碑变化推到台前；原首页课程目录仍保留在「全部课程」。
        </Typography>
      </Alert>

      {/* Instant course lookup */}
      <Box sx={{ mb: 3 }}>
        <FeedQuickSearch courses={initialCourses} />
      </Box>

      {/* Curated Discovery Section 1: Featured recent-offering reviews */}
      {overview.featured.length > 0 && (
        <Box sx={{ mb: 3.5 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              mb: 1.5,
              flexWrap: "wrap",
              gap: 1,
            }}
          >
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                近期开课 · 精选课评
              </Typography>
              <Typography variant="caption" color="text.secondary">
                优先推荐最近学期开设课程的高赞与高信息量评价（包含值得重读的历年神评）
              </Typography>
            </Box>
            <Button
              size="small"
              startIcon={<RefreshIcon />}
              onClick={handleShuffle}
              disabled={overviewRefreshing}
            >
              换一批推荐
            </Button>
          </Box>

          <Grid container spacing={2}>
            {overview.featured.map((item) => {
              const color = getInstituteColor(item.course.institute);
              const avg = averageScore(item.score);
              return (
                <Grid key={item.id} size={{ xs: 12, sm: 6 }}>
                  <Card
                    variant="outlined"
                    sx={{
                      height: "100%",
                      borderTop: 3,
                      borderTopColor: color,
                    }}
                  >
                    <CardActionArea
                      component={Link}
                      href={`/course/${item.course.id}#comment-${item.id}`}
                      sx={{
                        height: "100%",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "stretch",
                        justifyContent: "space-between",
                      }}
                    >
                      <CardContent sx={{ flex: 1 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 1,
                            mb: 1,
                          }}
                        >
                          <Stack
                            direction="row"
                            spacing={0.75}
                            sx={{ alignItems: "center", minWidth: 0 }}
                          >
                            <Chip
                              label={item.course.code}
                              size="small"
                              sx={{
                                bgcolor: color,
                                color: "#fff",
                                fontSize: "0.7rem",
                                height: 20,
                                fontWeight: 700,
                              }}
                            />
                            <Typography
                              variant="subtitle2"
                              sx={{ fontWeight: 700 }}
                              noWrap
                            >
                              {item.course.name}
                            </Typography>
                          </Stack>
                          <Chip
                            size="small"
                            label={`${avg.toFixed(1)} 分`}
                            sx={{
                              height: 20,
                              fontSize: "0.7rem",
                              fontWeight: 700,
                              bgcolor: alpha(color, 0.12),
                              color,
                              flexShrink: 0,
                            }}
                          />
                        </Box>

                        <Typography
                          variant="subtitle1"
                          sx={{
                            fontWeight: 700,
                            mb: 0.5,
                            display: "-webkit-box",
                            WebkitLineClamp: 1,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                          }}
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
                            minHeight: 40,
                          }}
                        >
                          {stripExcerpt(item.content, 92)}
                        </Typography>

                        <Box
                          sx={{
                            mt: 1.5,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 1,
                            flexWrap: "wrap",
                          }}
                        >
                          <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                            {item.freshness_tag === "classic_gem" && (
                              <Chip
                                icon={<AutoAwesomeIcon sx={{ fontSize: 12 }} />}
                                label="历年神评"
                                size="small"
                                color="warning"
                                variant="outlined"
                                sx={{ height: 19, fontSize: "0.66rem" }}
                              />
                            )}
                            <Typography variant="caption" color="text.secondary">
                              {item.semester
                                ? `${semesterToReadable(item.semester)} · `
                                : ""}
                              {getUserDisplayName(item.user, item.is_anonymous)}
                            </Typography>
                          </Stack>

                          <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                            <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.4 }}>
                              <ThumbUpOutlinedIcon sx={{ fontSize: 13, color: "text.secondary" }} />
                              <Typography variant="caption" color="text.secondary">
                                {item.like}
                              </Typography>
                            </Box>
                            {item.reply_count > 0 && (
                              <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.4 }}>
                                <ForumOutlinedIcon sx={{ fontSize: 13, color: "text.secondary" }} />
                                <Typography variant="caption" color="text.secondary">
                                  {item.reply_count}
                                </Typography>
                              </Box>
                            )}
                          </Stack>
                        </Box>
                      </CardContent>
                    </CardActionArea>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        </Box>
      )}

      {/* Curated Discovery Section 2: Polarizing (positive vs critical side-by-side) */}
      {overview.polarizing.length > 0 && (
        <Box sx={{ mb: 3.5 }}>
          <Box sx={{ mb: 1.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
              褒贬不一 · 观点碰撞
            </Typography>
            <Typography variant="caption" color="text.secondary">
              全库评分分歧最大的课程——同一门课，看看好评和吐槽各自怎么说
            </Typography>
          </Box>

          <Grid container spacing={2}>
            {overview.polarizing.slice(0, 2).map((course) => {
              const instColor = getInstituteColor(course.institute);
              return (
                <Grid key={course.course_id} size={{ xs: 12, md: 6 }}>
                  <Card variant="outlined" sx={{ height: "100%" }}>
                    <CardContent sx={{ pb: 1.5 }}>
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 1,
                          mb: 1.5,
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                            <Chip
                              label={course.course_code}
                              size="small"
                              sx={{
                                bgcolor: instColor,
                                color: "#fff",
                                fontSize: "0.68rem",
                                height: 19,
                              }}
                            />
                            <Typography
                              component={Link}
                              href={`/course/${course.course_id}`}
                              variant="subtitle1"
                              sx={{
                                fontWeight: 800,
                                color: "text.primary",
                                textDecoration: "none",
                                "&:hover": { color: "primary.main" },
                              }}
                              noWrap
                            >
                              {course.course_name}
                            </Typography>
                          </Stack>
                        </Box>
                        <Chip
                          size="small"
                          label={`${course.comment_num} 评 · 均分 ${course.avg_score.toFixed(1)}`}
                          variant="outlined"
                          sx={{ height: 22, fontSize: "0.7rem", flexShrink: 0 }}
                        />
                      </Box>

                      <Grid container spacing={1.25}>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <Card
                            variant="outlined"
                            sx={{
                              height: "100%",
                              borderColor: (t) => alpha(t.palette.success.main, 0.45),
                              bgcolor: (t) => alpha(t.palette.success.main, 0.04),
                            }}
                          >
                            <CardActionArea
                              component={Link}
                              href={`/course/${course.course_id}#comment-${course.positive.comment_id}`}
                              sx={{ height: "100%", p: 1.25 }}
                            >
                              <Stack
                                direction="row"
                                sx={{ justifyContent: "space-between", mb: 0.5 }}
                              >
                                <Typography
                                  variant="caption"
                                  color="success.main"
                                  sx={{ fontWeight: 700 }}
                                >
                                  好评观点 · {course.positive.score.toFixed(1)} 分
                                </Typography>
                              </Stack>
                              <Typography
                                variant="body2"
                                sx={{
                                  fontSize: "0.82rem",
                                  display: "-webkit-box",
                                  WebkitLineClamp: 3,
                                  WebkitBoxOrient: "vertical",
                                  overflow: "hidden",
                                }}
                              >
                                “{course.positive.excerpt}”
                              </Typography>
                            </CardActionArea>
                          </Card>
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                          <Card
                            variant="outlined"
                            sx={{
                              height: "100%",
                              borderColor: (t) => alpha(t.palette.warning.main, 0.5),
                              bgcolor: (t) => alpha(t.palette.warning.main, 0.04),
                            }}
                          >
                            <CardActionArea
                              component={Link}
                              href={`/course/${course.course_id}#comment-${course.critical.comment_id}`}
                              sx={{ height: "100%", p: 1.25 }}
                            >
                              <Stack
                                direction="row"
                                sx={{ justifyContent: "space-between", mb: 0.5 }}
                              >
                                <Typography
                                  variant="caption"
                                  color="warning.dark"
                                  sx={{ fontWeight: 700 }}
                                >
                                  槽点提醒 · {course.critical.score.toFixed(1)} 分
                                </Typography>
                              </Stack>
                              <Typography
                                variant="body2"
                                sx={{
                                  fontSize: "0.82rem",
                                  display: "-webkit-box",
                                  WebkitLineClamp: 3,
                                  WebkitBoxOrient: "vertical",
                                  overflow: "hidden",
                                }}
                              >
                                “{course.critical.excerpt}”
                              </Typography>
                            </CardActionArea>
                          </Card>
                        </Grid>
                      </Grid>
                    </CardContent>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        </Box>
      )}

      {/* Curated Discovery Section 3: Rating Shifts (annealing insight) */}
      {overview.trending_shifts.length > 0 && (
        <Box sx={{ mb: 3.5 }}>
          <Box sx={{ mb: 1.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
              口碑变化中
            </Typography>
            <Typography variant="caption" color="text.secondary">
              对比近 2 年评分与历史总评——这些课程的给分或体验近期发生了明显变化
            </Typography>
          </Box>

          <Grid container spacing={1.5}>
            {overview.trending_shifts.map((item) => {
              const isRising = item.trend === "rising";
              return (
                <Grid key={item.course_id} size={{ xs: 12, sm: 6, md: 3 }}>
                  <Card variant="outlined" sx={{ height: "100%" }}>
                    <CardActionArea
                      component={Link}
                      href={`/course/${item.course_id}`}
                      sx={{ height: "100%", p: 1.5 }}
                    >
                      <Stack
                        direction="row"
                        sx={{ justifyContent: "space-between", alignItems: "center", mb: 0.75 }}
                      >
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                          {item.course_code}
                        </Typography>
                        <Chip
                          size="small"
                          icon={
                            isRising ? (
                              <TrendingUpIcon sx={{ fontSize: 13 }} />
                            ) : (
                              <TrendingDownIcon sx={{ fontSize: 13 }} />
                            )
                          }
                          label={`${isRising ? "+" : ""}${item.delta.toFixed(1)}`}
                          color={isRising ? "success" : "warning"}
                          variant="outlined"
                          sx={{ height: 20, fontSize: "0.7rem", fontWeight: 700 }}
                        />
                      </Stack>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }} noWrap>
                        {item.course_name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                        历史 {item.raw_avg.toFixed(1)} → 近2年{" "}
                        <strong>{item.recent_avg.toFixed(1)}</strong>（{item.recent_comment_num} 条新评）
                      </Typography>
                    </CardActionArea>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        </Box>
      )}

      {/* Main 2-column Feed + Sticky Discovery Sidebar */}
      <Grid container spacing={3} sx={{ alignItems: "flex-start" }}>
        {/* Left: Multi-tab Interactive Review Stream */}
        <Grid size={{ xs: 12, md: 8 }}>
          <Card variant="outlined" sx={{ mb: 2 }}>
            <Box
              sx={{
                px: 1.5,
                pt: 0.5,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 1,
                borderBottom: 1,
                borderColor: "divider",
              }}
            >
              <Tabs
                value={tab}
                onChange={(_, next: FeedTab) => setTab(next)}
                variant="scrollable"
                scrollButtons="auto"
              >
                {STREAM_TABS.map((t) => (
                  <Tab
                    key={t.value}
                    value={t.value}
                    label={t.label}
                    sx={{ fontWeight: 700, minHeight: 44 }}
                  />
                ))}
              </Tabs>

              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={recentOnly}
                    onChange={(e) => setRecentOnly(e.target.checked)}
                  />
                }
                label={
                  <Typography variant="caption" color="text.secondary">
                    仅看近期开课
                  </Typography>
                }
                sx={{ mr: 0.5 }}
              />
            </Box>
            <Box sx={{ px: 2, py: 0.75, bgcolor: "action.hover" }}>
              <Typography variant="caption" color="text.secondary">
                {currentTabHint}
              </Typography>
            </Box>
          </Card>

          {isLoadingInitial ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
              <CircularProgress size={28} />
            </Box>
          ) : streamItems.length === 0 ? (
            <EmptyState
              message={
                recentOnly
                  ? "该分类下暂无近期开课的评价，试着关闭「仅看近期开课」吧"
                  : "暂无符合条件的评价"
              }
            />
          ) : (
            <>
              {streamItems.map((item) => (
                <FeedCommentCard key={`${tab}-${item.id}`} item={item} />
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
                  已浏览全部 {streamItems.length} 条评价
                </Typography>
              )}
            </>
          )}
        </Grid>

        {/* Right: Sticky Community Pulse + Needs Reviews + 4D Presets + Random */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Stack spacing={2.5} sx={{ position: { md: "sticky" }, top: { md: 88 } }}>
            {/* 1. Community Pulse + Random Explore */}
            <Card variant="outlined">
              <CardContent>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    mb: 1.5,
                  }}
                >
                  <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                    社区动态
                  </Typography>
                  {overview.pulse.latest_offering_semester && (
                    <Chip
                      label={`最新学期 ${overview.pulse.latest_offering_semester}`}
                      size="small"
                      variant="outlined"
                      sx={{ height: 20, fontSize: "0.68rem" }}
                    />
                  )}
                </Box>

                <Grid container spacing={1} sx={{ textAlign: "center", mb: 2 }}>
                  <Grid size={{ xs: 4 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                      {overview.pulse.comments_30d}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      近30天新评
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 4 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                      {overview.pulse.replies_30d}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      近30天讨论
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 4 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                      {overview.pulse.recent_offering_courses}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      近期开课数
                    </Typography>
                  </Grid>
                </Grid>

                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<CasinoIcon />}
                  onClick={handleRandomCourse}
                  disabled={overview.random_course_ids.length === 0}
                >
                  手气不错 · 随机逛一门近期课程
                </Button>
              </CardContent>
            </Card>

            {/* 2. Needs Fresh Reviews / Stale Update */}
            {overview.needs_reviews.length > 0 && (
              <Card variant="outlined">
                <CardContent sx={{ pb: 1.5 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                    急需新鲜评价 / 近况更新
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
                    近期开课的热门课程，正等待首评或最新学期实测来刷新评分
                  </Typography>

                  <Stack divider={<Divider flexItem />} spacing={1.25}>
                    {overview.needs_reviews.map((course) => (
                      <Box
                        key={course.course_id}
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 1,
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                            <Chip
                              label={
                                course.reason === "first_review"
                                  ? "缺首评"
                                  : "待刷新"
                              }
                              size="small"
                              color={
                                course.reason === "first_review"
                                  ? "primary"
                                  : "warning"
                              }
                              variant="outlined"
                              sx={{
                                height: 18,
                                fontSize: "0.65rem",
                                "& .MuiChip-label": { px: 0.6 },
                              }}
                            />
                            <Typography
                              component={Link}
                              href={`/course/${course.course_id}`}
                              variant="body2"
                              sx={{
                                fontWeight: 700,
                                color: "text.primary",
                                textDecoration: "none",
                                "&:hover": { color: "primary.main" },
                              }}
                              noWrap
                            >
                              {course.course_name}
                            </Typography>
                          </Stack>
                          <Typography variant="caption" color="text.secondary" sx={{ display: "block" }} noWrap>
                            {course.course_code}
                            {course.student_count ? ` · 约 ${course.student_count} 人选课` : ""}
                            {course.reason === "stale_update" && course.latest_comment_semester
                              ? ` · 上次 ${semesterToReadable(course.latest_comment_semester)}`
                              : ` · 当前 ${course.comment_num} 评`}
                          </Typography>
                        </Box>

                        <Button
                          component={Link}
                          href={`/course/${course.course_id}?write=1`}
                          size="small"
                          variant="text"
                          startIcon={<EditNoteIcon />}
                          sx={{ flexShrink: 0, minWidth: 0 }}
                        >
                          去写评
                        </Button>
                      </Box>
                    ))}
                  </Stack>
                </CardContent>
              </Card>
            )}

            {/* 3. Four-Dimension Quick Course Picks */}
            <Card variant="outlined">
              <CardContent sx={{ pb: 1.5 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1 }}>
                  按维度淘课
                </Typography>

                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mb: 1.5 }}>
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

                {activeDimPicks.length === 0 ? (
                  <Typography variant="caption" color="text.secondary">
                    暂无匹配的推荐课程
                  </Typography>
                ) : (
                  <Stack divider={<Divider flexItem />} spacing={1}>
                    {activeDimPicks.map((c) => {
                      const instColor = getInstituteColor(c.institute);
                      return (
                        <Box
                          key={c.course_id}
                          component={Link}
                          href={`/course/${c.course_id}`}
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 1,
                            textDecoration: "none",
                            color: "inherit",
                            "&:hover .course-pick-name": { color: "primary.main" },
                          }}
                        >
                          <Box sx={{ minWidth: 0 }}>
                            <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                              <Box
                                sx={{
                                  width: 6,
                                  height: 6,
                                  borderRadius: "50%",
                                  bgcolor: instColor,
                                  flexShrink: 0,
                                }}
                              />
                              <Typography
                                className="course-pick-name"
                                variant="body2"
                                sx={{ fontWeight: 700 }}
                                noWrap
                              >
                                {c.course_name}
                              </Typography>
                            </Stack>
                            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                              {c.course_code} · {c.highlight_label}
                            </Typography>
                          </Box>
                          <Typography
                            variant="subtitle2"
                            sx={{ fontWeight: 800, color: "primary.main", flexShrink: 0 }}
                          >
                            {c.avg_score.toFixed(1)}
                          </Typography>
                        </Box>
                      );
                    })}
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>
    </Container>
  );
}
