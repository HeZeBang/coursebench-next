"use client";

import { ViewTransition } from "react";
import Link from "next/link";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Rating from "@mui/material/Rating";
import { useTheme } from "@mui/material/styles";

import type { Course } from "@/types";
import {
  getScoreInfo,
  getInstituteDisplayColor,
  getInstituteAbbr,
  getContrastTextColor,
  ENOUGH_DATA_THRESHOLD,
  judgeItems,
  getJudgeInfo,
} from "@/constants";
import { parseScore, averageScore } from "@/utils";

interface TeacherCourseCardProps {
  course: Course;
}

export default function TeacherCourseCard({ course }: TeacherCourseCardProps) {
  const theme = useTheme();
  const avg = averageScore(course.score);
  const score = parseScore(avg, course.comment_num);
  const hasEnoughData = course.comment_num >= ENOUGH_DATA_THRESHOLD;
  const { label: scoreLabel, color: scoreColor } = getScoreInfo(
    avg,
    course.comment_num,
  );
  const instColor = getInstituteDisplayColor(
    course.institute,
    theme.palette.mode,
  );
  const instTextColor = getContrastTextColor(instColor);

  return (
    <ViewTransition
      name={`course-card-${course.id}`}
      share="md-container"
      default="none"
    >
      <Card
        elevation={1}
        sx={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          transition: theme.transitions.create(["box-shadow", "transform"], {
            duration: theme.transitions.duration.short,
            easing: theme.transitions.easing.easeInOut,
          }),
          "&:hover": {
            boxShadow: theme.shadows[4],
            transform: "translateY(-2px)",
          },
          "&:active": {
            transform: "translateY(0)",
          },
        }}
      >
        <CardActionArea
          component={Link}
          href={`/course/${course.id}`}
          transitionTypes={["nav-forward"]}
          sx={{
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "stretch",
          }}
        >
          <Box sx={{ height: 4, bgcolor: instColor }} />

          <CardContent
            sx={{
              flexGrow: 1,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 1,
              }}
            >
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <ViewTransition
                  name={`course-title-${course.id}`}
                  share="md-shared-text"
                  default="none"
                >
                  <Typography
                    variant="subtitle1"
                    sx={{
                      fontWeight: 500,
                      lineHeight: 1.35,
                      width: "fit-content",
                      maxWidth: "100%",
                    }}
                    noWrap
                  >
                    {course.name}
                  </Typography>
                </ViewTransition>
                <Box
                  sx={{
                    display: "flex",
                    gap: 0.75,
                    alignItems: "center",
                    mt: 0.25,
                  }}
                >
                  <ViewTransition
                    name={`course-code-${course.id}`}
                    share="md-shared-chip"
                    default="none"
                  >
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        fontFamily: "var(--font-roboto-mono), monospace",
                        width: "fit-content",
                      }}
                    >
                      {course.code}
                    </Typography>
                  </ViewTransition>
                  <Rating value={score} precision={0.1} size="small" readOnly />
                </Box>
              </Box>

              <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                <ViewTransition
                  name={`course-score-${course.id}`}
                  share="md-shared-text"
                  default="none"
                >
                  <Typography
                    sx={{
                      fontSize: "1.25rem",
                      fontWeight: 500,
                      color: hasEnoughData ? scoreColor : "text.disabled",
                      lineHeight: 1.1,
                      fontVariantNumeric: "tabular-nums",
                      width: "fit-content",
                      ml: "auto",
                    }}
                  >
                    {hasEnoughData ? score.toFixed(1) : "—"}
                  </Typography>
                </ViewTransition>
                <Typography
                  variant="caption"
                  sx={{
                    display: "block",
                    fontSize: "0.65rem",
                    color: hasEnoughData ? scoreColor : "text.secondary",
                  }}
                >
                  {scoreLabel}
                </Typography>
              </Box>
            </Box>

            {/* Dimension chips */}
            <Box
              sx={{
                display: "grid",
                gap: 0.75,
                width: "100%",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                my: 1.5,
              }}
            >
              {judgeItems.map((itemLabel, i) => {
                const info = hasEnoughData
                  ? getJudgeInfo(i, course.score[i])
                  : { label: "数据不足", color: "#757575" };
                return (
                  <Box
                    key={itemLabel}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 0.5,
                    }}
                  >
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontWeight: 500, whiteSpace: "nowrap" }}
                    >
                      {itemLabel}
                    </Typography>
                    <Chip
                      label={info.label}
                      size="small"
                      sx={{
                        color: getContrastTextColor(info.color),
                        backgroundColor: info.color,
                        fontSize: "0.68rem",
                        height: 20,
                        "& .MuiChip-label": { px: 0.75 },
                      }}
                    />
                  </Box>
                );
              })}
            </Box>

            <Divider sx={{ mt: "auto", mb: 1.25 }} />

            <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
              <Chip
                label={getInstituteAbbr(course.institute)}
                size="small"
                sx={{
                  bgcolor: instColor,
                  color: instTextColor,
                  fontSize: "0.7rem",
                  height: 22,
                }}
              />
              <Chip
                label={`${course.credit} 学分`}
                size="small"
                variant="outlined"
                sx={{ fontSize: "0.7rem", height: 22 }}
              />
              <Chip
                label={`${course.comment_num} 评价`}
                size="small"
                variant="outlined"
                sx={{ fontSize: "0.7rem", height: 22 }}
              />
            </Box>
          </CardContent>
        </CardActionArea>
      </Card>
    </ViewTransition>
  );
}
