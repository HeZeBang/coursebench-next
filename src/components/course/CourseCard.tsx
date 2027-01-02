"use client";

import Link from "next/link";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import { useTheme } from "@mui/material/styles";

import type { Course } from "@/types";
import {
  getScoreInfo,
  getInstituteDisplayColor,
  getInstituteAbbr,
  getContrastTextColor,
  ENOUGH_DATA_THRESHOLD,
  getJudgeInfo,
  judgeItems,
} from "@/constants";
import { parseScore, averageScore } from "@/utils";

interface CourseCardProps {
  course: Course;
}

export default function CourseCard({ course }: CourseCardProps) {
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
  const instAbbr = getInstituteAbbr(course.institute);

  return (
    <Card
      elevation={1}
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        transition: theme.transitions.create("box-shadow", {
          duration: theme.transitions.duration.short,
        }),
        "&:hover": {
          boxShadow: theme.shadows[4],
        },
      }}
    >
      <CardActionArea
        component={Link}
        href={`/course/${course.id}`}
        sx={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
        }}
      >
        {/* Institute header strip */}
        <Box
          sx={{
            px: 2,
            py: 0.75,
            backgroundColor: instColor,
            color: instTextColor,
            display: "flex",
            gap: 1,
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Typography
            variant="caption"
            sx={{
              color: "inherit",
              fontWeight: 500,
              fontFamily: "var(--font-roboto-mono), monospace",
              letterSpacing: "0.02em",
            }}
          >
            {course.code}
          </Typography>
          <Typography variant="caption" sx={{ color: "inherit", opacity: 0.92 }} noWrap>
            {course.institute}
          </Typography>
        </Box>

        <CardContent
          sx={{
            flexGrow: 1,
            display: "flex",
            flexDirection: "column",
            pt: 1.5,
            pb: "14px !important",
          }}
        >
          <Typography
            variant="h6"
            component="div"
            sx={{
              fontSize: "1.05rem",
              fontWeight: 500,
              lineHeight: 1.35,
              mb: course.name_en ? 0.25 : 1.25,
            }}
            noWrap
          >
            {course.name}
          </Typography>
          {course.name_en && (
            <Typography
              variant="caption"
              color="text.secondary"
              component="div"
              sx={{ mb: 1.25 }}
              noWrap
            >
              {course.name_en}
            </Typography>
          )}

          {/* Dimension badges + Overall score */}
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 1.5,
              mb: 1.25,
            }}
          >
            <Box
              sx={{
                display: "grid",
                gap: 0.75,
                width: "100%",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              }}
            >
              {judgeItems.map((itemLabel, i) => {
                const info = hasEnoughData
                  ? getJudgeInfo(i, course.score[i])
                  : { label: "数据不足", color: "#757575" };
                return (
                  <Box
                    key={itemLabel}
                    sx={{ display: "flex", alignItems: "center", gap: 0.75 }}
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
                        backgroundColor: info.color,
                        color: getContrastTextColor(info.color),
                        fontSize: "0.68rem",
                        height: 20,
                        "& .MuiChip-label": {
                          px: 0.75,
                        },
                      }}
                    />
                  </Box>
                );
              })}
            </Box>

            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                minWidth: 56,
                flexShrink: 0,
              }}
            >
              <Typography
                sx={{
                  fontSize: "1.65rem",
                  fontWeight: 500,
                  color: scoreColor,
                  lineHeight: 1.1,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {hasEnoughData ? score.toFixed(1) : "—"}
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  color: hasEnoughData ? scoreColor : "text.secondary",
                  fontSize: "0.68rem",
                  fontWeight: 500,
                  mt: 0.25,
                }}
              >
                {scoreLabel}
              </Typography>
            </Box>
          </Box>

          <Divider sx={{ mt: "auto", mb: 1.25 }} />

          {/* Metadata chips */}
          <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
            <Chip
              label={instAbbr}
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
  );
}
