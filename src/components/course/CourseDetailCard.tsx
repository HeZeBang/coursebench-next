"use client";

import { useMemo, ViewTransition } from "react";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import LinearProgress from "@mui/material/LinearProgress";
import Rating from "@mui/material/Rating";
import { useTheme } from "@mui/material/styles";
import NextLink from "next/link";

import type { CourseDetail, GroupTeacher, Comment } from "@/types";
import {
  getScoreInfo,
  getInstituteDisplayColor,
  getContrastTextColor,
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
}

export default function CourseDetailCard({
  course,
  comments = [],
}: CourseDetailCardProps) {
  const theme = useTheme();
  const teachers = useMemo(() => collectTeachers(course), [course]);
  const instColor = getInstituteDisplayColor(
    course.institute,
    theme.palette.mode,
  );

  // Calculate dynamic scores based on filtered comments
  const dynamicScores = useMemo(() => {
    const dimensionSums = [0, 0, 0, 0];
    let validCommentCount = 0;

    for (const comment of comments) {
      if (comment.score && comment.score.length >= 4) {
        validCommentCount++;
        for (let i = 0; i < 4; i++) {
          dimensionSums[i] += comment.score[i];
        }
      }
    }

    const dimensionScores =
      validCommentCount > 0
        ? dimensionSums.map((sum) => sum / validCommentCount)
        : [0, 0, 0, 0];

    const avg = averageScore(dimensionScores);

    return {
      avg,
      score: parseScore(avg, validCommentCount),
      hasEnoughData: validCommentCount >= ENOUGH_DATA_THRESHOLD,
      dimensionScores,
      commentCount: validCommentCount,
    };
  }, [comments]);

  const { avg, score, hasEnoughData, dimensionScores, commentCount } =
    dynamicScores;
  const { label: scoreLabel, color: scoreColor } = getScoreInfo(
    avg,
    commentCount,
  );

  const starDistribution = useMemo(
    () => calculateStarDistribution(comments),
    [comments],
  );
  const starPercentages = useMemo(
    () => starDistributionToPercentages(starDistribution),
    [starDistribution],
  );

  return (
    <ViewTransition
      name={`course-card-${course.id}`}
      share="md-container"
      default="none"
    >
      <Card sx={{ width: "100%", overflow: "hidden" }}>
        {/* Institute accent strip */}
        <Box sx={{ height: 4, bgcolor: instColor }} />

        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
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
                {/* Name + meta */}
                <Box>
                  <ViewTransition
                    name={`course-title-${course.id}`}
                    share="md-shared-text"
                    default="none"
                  >
                    <Typography
                      variant="h4"
                      sx={{
                        fontWeight: 500,
                        width: "fit-content",
                        maxWidth: "100%",
                      }}
                    >
                      {course.name}
                    </Typography>
                  </ViewTransition>
                  {course.name_en && (
                    <Typography
                      variant="subtitle1"
                      color="text.secondary"
                      sx={{ mt: 0.25, fontWeight: 400 }}
                    >
                      {course.name_en}
                    </Typography>
                  )}
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: 0.75,
                      mt: 1.25,
                    }}
                  >
                    <ViewTransition
                      name={`course-code-${course.id}`}
                      share="md-shared-chip"
                      default="none"
                    >
                      <Chip
                        label={course.code}
                        size="small"
                        sx={{
                          bgcolor: instColor,
                          color: getContrastTextColor(instColor),
                          fontFamily: "var(--font-roboto-mono), monospace",
                          fontSize: "0.75rem",
                        }}
                      />
                    </ViewTransition>
                  <Chip
                    label={`${course.credit} 学分`}
                    size="small"
                    variant="outlined"
                  />
                  {course.class_hour ? (
                    <Chip
                      label={`${course.class_hour} 学时`}
                      size="small"
                      variant="outlined"
                    />
                  ) : null}
                  {course.category ? (
                    <Chip
                      label={course.category}
                      size="small"
                      variant="outlined"
                    />
                  ) : null}
                  <Chip
                    label={`${course.comment_num} 条评价`}
                    size="small"
                    variant="outlined"
                  />
                </Box>
              </Box>

              {/* Institute */}
              <Box sx={{ mt: 2.5 }}>
                <Typography variant="subtitle2" color="text.secondary">
                  开课单位
                </Typography>
                <Typography variant="body1" sx={{ mt: 0.25 }}>
                  {course.institute}
                </Typography>
              </Box>

              {/* Teachers */}
              {teachers.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="subtitle2" color="text.secondary">
                    授课教师
                  </Typography>
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 0.75,
                      mt: 0.75,
                    }}
                  >
                    {teachers.map((t) => (
                      <Chip
                        key={t.id}
                        component={NextLink}
                        href={`/teacher/${t.id}`}
                        transitionTypes={["nav-forward"]}
                        clickable
                        size="small"
                        variant="outlined"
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
            <Typography variant="subtitle1" sx={{ fontWeight: 500, mb: 1 }}>
              评分概览
            </Typography>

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
                  minWidth: 108,
                }}
              >
                {/* Overall score */}
                <Box sx={{ display: "flex", alignItems: "baseline" }}>
                  <ViewTransition
                    name={`course-score-${course.id}`}
                    share="md-shared-text"
                    default="none"
                  >
                    <Typography
                      variant="h3"
                      sx={{
                        fontWeight: 500,
                        fontVariantNumeric: "tabular-nums",
                        color: hasEnoughData ? scoreColor : "text.disabled",
                        lineHeight: 1.1,
                        width: "fit-content",
                      }}
                    >
                      {hasEnoughData ? score.toFixed(1) : "—"}
                    </Typography>
                  </ViewTransition>
                  <Typography
                    variant="h6"
                    sx={{
                      fontWeight: 400,
                      ml: 0.5,
                      color: hasEnoughData ? scoreColor : "text.disabled",
                    }}
                  >
                    /5
                  </Typography>
                </Box>

                <Chip
                  label={hasEnoughData ? scoreLabel : "数据不足"}
                  size="small"
                  sx={{
                    bgcolor: scoreColor,
                    color: getContrastTextColor(scoreColor),
                    fontWeight: 500,
                    height: 22,
                  }}
                />
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ mt: 0.25 }}
                >
                  {commentCount} 人评分
                </Typography>
              </Box>

              <Divider orientation="vertical" flexItem sx={{ my: 1 }} />

              {/* Star distribution bars */}
              <Box sx={{ my: 1, flexGrow: 1 }}>
                {[5, 4, 3, 2, 1].map((star) => {
                  const barColor = hasEnoughData
                    ? (scoreInfo[star + 1]?.color ?? "#757575")
                    : "#9e9e9e";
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
                      sx={{ display: "flex", alignItems: "center", mb: 0.5 }}
                      title={`${count} 人评为 ${star} 星`}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          mr: 0.5,
                          minWidth: 12,
                          fontVariantNumeric: "tabular-nums",
                        }}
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
                          height: 6,
                          borderRadius: 3,
                          bgcolor: `${barColor}24`,
                          "& .MuiLinearProgress-bar": {
                            bgcolor: barColor,
                            borderRadius: 3,
                          },
                        }}
                      />
                      <Typography
                        variant="caption"
                        sx={{
                          ml: 1,
                          minWidth: 24,
                          textAlign: "right",
                          color: "text.secondary",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {count > 0 ? count : ""}
                      </Typography>
                    </Box>
                  );
                })}
              </Box>
            </Box>

            {/* Dimension scores */}
            {dimensionScores && dimensionScores.length >= 4 && (
              <Grid container spacing={1} sx={{ mt: 2 }}>
                {judgeItems.map((label, i) => {
                  const dimScore = parseScore(dimensionScores[i], commentCount);
                  const info =
                    dimScore > 0
                      ? getJudgeInfo(i, dimensionScores[i])
                      : { label: "数据不足", color: "#757575" };
                  return (
                    <Grid key={label} size={{ xs: 6, sm: 3, md: 6 }}>
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          px: 1.25,
                          py: 0.75,
                          borderRadius: 1,
                          bgcolor: "action.hover",
                        }}
                      >
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                          {label}
                        </Typography>
                        <Chip
                          label={info.label}
                          size="small"
                          sx={{
                            bgcolor: info.color,
                            color: getContrastTextColor(info.color),
                            fontSize: "0.7rem",
                            height: 20,
                            "& .MuiChip-label": { px: 0.75 },
                          }}
                        />
                      </Box>
                    </Grid>
                  );
                })}
              </Grid>
            )}
          </Grid>
        </Grid>
      </CardContent>
    </Card>
    </ViewTransition>
  );
}
