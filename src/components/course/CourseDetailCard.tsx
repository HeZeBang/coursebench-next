"use client";

import { useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import LinearProgress from "@mui/material/LinearProgress";
import Rating from "@mui/material/Rating";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Tooltip from "@mui/material/Tooltip";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import NextLink from "next/link";

import type { CourseDetail, GroupTeacher, Comment } from "@/types";
import {
  getScoreInfo,
  judgeItems,
  getJudgeInfo,
  ENOUGH_DATA_THRESHOLD,
  scoreInfo,
} from "@/constants";
import {
  parseScore,
  averageScore,
  calculateStarDistribution,
  starDistributionToPercentages,
  computeAnnealedScores,
  semesterToReadable,
} from "@/utils";

/* ── helpers ─────────────────────────────────────────────── */

/** Deduplicated list of teachers from all groups */
function collectTeachers(course: CourseDetail): GroupTeacher[] {
  const seen = new Set<number>();
  const result: GroupTeacher[] = [];
  for (const g of course.groups ?? []) {
    for (const t of g.teachers ?? []) {
      if (t.name === "其他") continue;
      if (!seen.has(t.id)) {
        seen.add(t.id);
        result.push(t);
      }
    }
  }
  return result;
}

/* ── component ───────────────────────────────────────────── */

interface CourseDetailCardProps {
  course: CourseDetail;
  comments?: Comment[];
  onWriteReview?: () => void;
}

export default function CourseDetailCard({
  course,
  comments = [],
  onWriteReview,
}: CourseDetailCardProps) {
  const teachers = useMemo(() => collectTeachers(course), [course]);
  const [scoreMode, setScoreMode] = useState<"annealed" | "raw">("annealed");

  // Calculate dynamic annealed & raw scores based on filtered comments
  const dynamicScores = useMemo(() => {
    const annealed = computeAnnealedScores(comments, {
      latestSemester: course.latest_semester,
    });
    const activeDims =
      scoreMode === "annealed" ? annealed.score : annealed.raw_score;
    const avg = averageScore(activeDims);
    const rawAvg = averageScore(annealed.raw_score);
    const recentAvg = averageScore(annealed.recent_score);

    return {
      avg,
      rawAvg,
      recentAvg,
      score: parseScore(avg, annealed.valid_comment_num),
      hasEnoughData: annealed.valid_comment_num >= ENOUGH_DATA_THRESHOLD,
      dimensionScores: activeDims,
      commentCount: annealed.valid_comment_num,
      recentCommentCount: annealed.recent_comment_num,
      scoreTrend: annealed.score_trend,
      scoreDelta: annealed.score_delta,
      latestCommentSemester: annealed.latest_comment_semester,
      isStale: annealed.is_stale,
    };
  }, [comments, course.latest_semester, scoreMode]);

  const {
    avg,
    rawAvg,
    recentAvg,
    score,
    hasEnoughData,
    dimensionScores,
    commentCount,
    recentCommentCount,
    scoreTrend,
    scoreDelta,
    latestCommentSemester,
    isStale,
  } = dynamicScores;
  const { label: scoreLabel, color: scoreColor } = getScoreInfo(
    avg,
    commentCount,
  );

  // Calculate star distribution from comments
  const starDistribution = useMemo(
    () => calculateStarDistribution(comments),
    [comments],
  );
  const starPercentages = useMemo(
    () => starDistributionToPercentages(starDistribution),
    [starDistribution],
  );

  return (
    <Card sx={{ width: "100%" }}>
      <CardContent>
        <Grid container spacing={3}>
          {/* ─── Left column: course info ─── */}
          <Grid size={{ xs: 12, md: "grow" }}>
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                height: "100%",
              }}
            >
              {/* Name + meta chips */}
              <Box>
                <Typography sx={{ fontWeight: 700 }} variant="h4">
                  {course.name}
                </Typography>
                {course.name_en && (
                  <Typography
                    variant="subtitle1"
                    color="text.secondary"
                    sx={{ mt: 0.25 }}
                  >
                    {course.name_en}
                  </Typography>
                )}
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                  sx={{ mt: 0.5 }}
                >
                  {[
                    course.code,
                    `${course.credit} 学分`,
                    course.class_hour ? `${course.class_hour} 学时` : null,
                    course.category || null,
                    `${course.comment_num} 评论`,
                  ]
                    .filter(Boolean)
                    .join(" | ")}
                </Typography>
              </Box>

              {/* Institute */}
              <Box sx={{ mt: 3 }}>
                <Typography variant="subtitle1">开课单位:</Typography>
                <Typography variant="body2" color="text.secondary">
                  {course.institute}
                </Typography>
              </Box>

              {/* Teachers */}
              {teachers.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="subtitle1">授课老师:</Typography>
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 0.5,
                      mt: 0.5,
                    }}
                  >
                    {teachers.map((t, idx) => (
                      <Chip
                        key={t.id}
                        component={NextLink}
                        href={`/teacher/${t.id}`}
                        clickable
                        size="small"
                        label={t.name}
                      />
                    ))}
                  </Box>
                </Box>
              )}
            </Box>
          </Grid>

          {/* ─── Right column: ratings ─── */}
          <Grid size={{ xs: 12, md: 5 }}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
                flexWrap: "wrap",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <Typography sx={{ fontWeight: 700 }} variant="subtitle1">
                  Ratings &amp; Reviews
                </Typography>
                <Tooltip
                  title="当前评分采用时间退火加权（半衰期 2 年，历史最低权重 0.15），让近期学期的给分与作业量变化更快体现；可随时切换查看历史等权均分。"
                >
                  <InfoOutlinedIcon
                    sx={{ fontSize: 16, color: "text.secondary", cursor: "help" }}
                  />
                </Tooltip>
              </Box>
              {hasEnoughData && (
                <ToggleButtonGroup
                  size="small"
                  exclusive
                  value={scoreMode}
                  onChange={(_, v) => v && setScoreMode(v)}
                  sx={{
                    "& .MuiToggleButton-root": {
                      py: 0.25,
                      px: 1,
                      fontSize: "0.72rem",
                    },
                  }}
                >
                  <ToggleButton value="annealed">近期加权</ToggleButton>
                  <ToggleButton value="raw">历史均分</ToggleButton>
                </ToggleButtonGroup>
              )}
            </Box>

            <Box
              sx={{
                display: "flex",
                gap: 2,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  gap: 0.5,
                  flexDirection: "column",
                  alignItems: "center",
                  minWidth: "7rem",
                }}
              >
                {/* Overall score */}
                <Box sx={{ display: "flex", alignItems: "baseline" }}>
                  {hasEnoughData ? (
                    <>
                      <Typography
                        variant="h3"
                        
                        sx={{ fontWeight: 700, fontFamily: "Arial, serif", color: scoreColor }}
                      >
                        {(score / 1).toFixed(1)}
                      </Typography>
                    </>
                  ) : (
                    <Typography
                      variant="h3"
                      
                      sx={{ fontWeight: 700, fontFamily: "Arial, serif", color: "#B0B0B0" }}
                    >
                      -
                    </Typography>
                  )}
                  <Typography
                    variant="h5"
                    
                    sx={{ fontWeight: 700,
                      ml: 0.5,
                      color: hasEnoughData ? scoreColor : "#B0B0B0",
                    }}
                  >
                    /5
                  </Typography>
                </Box>

                {hasEnoughData ? (
                  <Chip
                    label={scoreLabel}
                    size="small"
                    sx={{
                      bgcolor: scoreColor,
                      color: "#fff",
                      fontWeight: 600,
                    }}
                  />
                ) : (
                  <Chip
                    label="数据不足"
                    size="small"
                    sx={{
                      bgcolor: scoreColor,
                      color: "#fff",
                      fontWeight: 600,
                    }}
                  />
                )}
                <Typography sx={{ fontSize: 12 }}
                  variant="body2"
                  
                  color="text.secondary"
                >
                  {commentCount} 人评分
                </Typography>
                {hasEnoughData && scoreTrend === "rising" && (
                  <Tooltip
                    title={`近 2 年 ${recentCommentCount} 条评价均分 ${recentAvg.toFixed(1)}，较历史均分 ${rawAvg.toFixed(1)} 上升 +${scoreDelta.toFixed(1)}`}
                  >
                    <Chip
                      icon={<TrendingUpIcon sx={{ fontSize: 14 }} />}
                      label="近期回暖"
                      size="small"
                      color="success"
                      variant="outlined"
                      sx={{ height: 22, fontSize: "0.7rem" }}
                    />
                  </Tooltip>
                )}
                {hasEnoughData && scoreTrend === "falling" && (
                  <Tooltip
                    title={`近 2 年 ${recentCommentCount} 条评价均分 ${recentAvg.toFixed(1)}，较历史均分 ${rawAvg.toFixed(1)} 变化 ${scoreDelta.toFixed(1)}`}
                  >
                    <Chip
                      icon={<TrendingDownIcon sx={{ fontSize: 14 }} />}
                      label="近期走低"
                      size="small"
                      color="warning"
                      variant="outlined"
                      sx={{ height: 22, fontSize: "0.7rem" }}
                    />
                  </Tooltip>
                )}
              </Box>

              <Divider orientation="vertical" flexItem sx={{ my: 2 }} />

              {/* Star distribution bars */}
              <Box sx={{ my: 2, flexGrow: "1" }}>
                {[5, 4, 3, 2, 1].map((star) => {
                  const barColor = hasEnoughData
                    ? (scoreInfo[star + 1]?.color ?? "#B0B0B0")
                    : "#B0B0B0";
                  const percentage =
                    hasEnoughData && comments.length > 0
                      ? starPercentages[star - 1]
                      : 0;
                  const count =
                    hasEnoughData && comments.length > 0
                      ? starDistribution[star - 1]
                      : 0;
                  return (
                    <Box
                      key={star}
                      sx={{ display: "flex", alignItems: "center", mb: 0.25 }}
                      title={`${count} 人评为 ${star} 星`}
                    >
                      <Typography
                        variant="body2"
                        sx={{ mr: 0.5, minWidth: 12 }}
                      >
                        {star}
                      </Typography>
                      <Rating
                        value={1}
                        max={1}
                        readOnly
                        size="small"
                        sx={{ mr: 1 }}
                      />
                      <LinearProgress
                        variant="determinate"
                        value={percentage}
                        sx={{
                          flex: 1,
                          height: 4,
                          borderRadius: 2,
                          bgcolor: `${barColor}22`,
                          "& .MuiLinearProgress-bar": { bgcolor: barColor },
                        }}
                      />
                      <Typography
                        variant="caption"
                        sx={{
                          ml: 1,
                          minWidth: 28,
                          fontSize: 10,
                          color: "text.secondary",
                        }}
                      >
                        {count > 0 ? count : ""}
                      </Typography>
                    </Box>
                  );
                })}
              </Box>
            </Box>

            {/* Dimension scores as chips (matching Vue layout) */}
            {dimensionScores && dimensionScores.length >= 4 && (
              <Grid container spacing={1} sx={{ mt: 2 }}>
                {judgeItems.map((label, i) => {
                  const dimScore = parseScore(dimensionScores[i], commentCount);
                  const info =
                    dimScore > 0
                      ? getJudgeInfo(i, dimensionScores[i])
                      : { label: "数据不足", color: "#B0B0B0" };
                  return (
                    <Grid key={label} size={{ xs: 6, sm: 3, md: 6 }}>
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 1,
                        }}
                      >
                        <Typography
                          variant="body2"
                          
                          sx={{ fontWeight: 700, minWidth: 57 }}
                        >
                          {label}
                        </Typography>
                        <Chip
                          label={info.label}
                          size="small"
                          sx={{
                            bgcolor: info.color,
                            color: "#fff",
                            fontSize: "0.75rem",
                            height: 20,
                          }}
                        />
                      </Box>
                    </Grid>
                  );
                })}
              </Grid>
            )}

            {isStale && (
              <Alert
                severity="info"
                variant="outlined"
                sx={{ mt: 2, py: 0.5, alignItems: "center" }}
                action={
                  onWriteReview ? (
                    <Button
                      size="small"
                      color="inherit"
                      onClick={onWriteReview}
                      sx={{ whiteSpace: "nowrap" }}
                    >
                      去补充
                    </Button>
                  ) : undefined
                }
              >
                <Typography variant="caption">
                  这门课近期有开课，但
                  {latestCommentSemester
                    ? `最近评价停留在 ${semesterToReadable(latestCommentSemester)}`
                    : "暂无近期评价"}
                  ，给分与作业量可能已变化。
                </Typography>
              </Alert>
            )}
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
}
