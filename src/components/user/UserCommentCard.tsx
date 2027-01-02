"use client";

import Link from "next/link";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardActions from "@mui/material/CardActions";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import MuiLink from "@mui/material/Link";
import Tooltip from "@mui/material/Tooltip";
import { useTheme } from "@mui/material/styles";
import AccessTime from "@mui/icons-material/AccessTime";
import RateReviewOutlined from "@mui/icons-material/RateReviewOutlined";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import ThumbUpOutlined from "@mui/icons-material/ThumbUpOutlined";
import Update from "@mui/icons-material/Update";

import type { Comment } from "@/types";
import {
  getInstituteDisplayColor,
  getContrastTextColor,
} from "@/constants";
import { getUserDisplayName, unixToReadable } from "@/utils";
import { semesterToReadable, timeAgo } from "@/utils/formatTime";
import UserAvatar from "./UserAvatar";
import SmartMarkdown from "../mdx/SmartMarkdown";

interface UserCommentCardProps {
  comment: Comment;
}

export default function UserCommentCard({ comment }: UserCommentCardProps) {
  const theme = useTheme();
  const instColor = getInstituteDisplayColor(
    comment.course.institute,
    theme.palette.mode,
  );
  const displayName = getUserDisplayName(comment.user, comment.is_anonymous);
  const isEdited =
    comment.update_time && comment.update_time !== comment.post_time;

  return (
    <Card sx={{ mb: 2 }}>
      <CardContent sx={{ pb: 1.5 }}>
        {/* Header */}
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 1,
            mb: 1.5,
          }}
        >
          <Box sx={{ display: "flex", gap: 1.25, alignItems: "center", minWidth: 0 }}>
            <UserAvatar
              userProfile={comment.is_anonymous ? null : comment.user}
              size={40}
            />
            <Box sx={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
              <Box
                sx={{
                  display: "flex",
                  gap: 0.75,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <MuiLink
                  component={Link}
                  href={`/course/${comment.course.id}`}
                  underline="hover"
                  color="text.primary"
                  variant="subtitle2"
                  sx={{ fontWeight: 500 }}
                >
                  {comment.course.name}
                </MuiLink>
                <Chip
                  label={comment.course.code}
                  size="small"
                  sx={{
                    backgroundColor: instColor,
                    color: getContrastTextColor(instColor),
                    fontFamily: "var(--font-roboto-mono), monospace",
                    fontSize: "0.68rem",
                    height: 20,
                    "& .MuiChip-label": { px: 0.75 },
                  }}
                />
              </Box>
              <Typography variant="caption" color="text.secondary">
                {displayName}
              </Typography>
            </Box>
          </Box>

          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: 0.25,
            }}
          >
            <Tooltip title={`发布于 ${unixToReadable(comment.post_time)}`}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.5,
                  color: "text.secondary",
                }}
              >
                <RateReviewOutlined sx={{ fontSize: 14 }} />
                <Typography variant="caption" color="text.secondary">
                  {timeAgo(comment.post_time)}
                </Typography>
              </Box>
            </Tooltip>
            {isEdited && (
              <Tooltip title={`最后编辑于 ${unixToReadable(comment.update_time)}`}>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 0.5,
                    color: "text.secondary",
                  }}
                >
                  <Update sx={{ fontSize: 14 }} />
                  <Typography variant="caption" color="text.secondary">
                    {timeAgo(comment.update_time)}
                  </Typography>
                </Box>
              </Tooltip>
            )}
          </Box>
        </Box>

        {/* Title + Meta */}
        <Box sx={{ mb: 1.25 }}>
          <Typography
            variant="h6"
            sx={{ fontSize: "1.05rem", fontWeight: 500, mb: 0.75 }}
          >
            {comment.title || "无标题"}
          </Typography>

          <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
            {comment.semester > 0 && (
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.5,
                  color: "text.secondary",
                }}
              >
                <AccessTime sx={{ fontSize: 15 }} />
                <Typography variant="caption" color="text.secondary">
                  {semesterToReadable(comment.semester)}
                </Typography>
              </Box>
            )}

            {comment.group.teachers.length > 0 && (
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.5,
                  color: "text.secondary",
                }}
              >
                <SchoolOutlined sx={{ fontSize: 15 }} />
                <Typography variant="caption" color="text.secondary">
                  {comment.group.teachers.map((e) => e.name).join("、")}
                </Typography>
              </Box>
            )}
          </Box>
        </Box>

        {/* Markdown preview */}
        {comment.content && <SmartMarkdown content={comment.content} noExpand />}
      </CardContent>

      <Divider />

      <CardActions sx={{ px: 2, py: 1 }}>
        <Button
          size="small"
          component={Link}
          href={`/course/${comment.course.id}#comment-${comment.id}`}
        >
          阅读全文
        </Button>
        <Box sx={{ flexGrow: 1 }} />
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            pr: 0.5,
            color: "text.secondary",
          }}
        >
          <ThumbUpOutlined sx={{ fontSize: 15 }} />
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontVariantNumeric: "tabular-nums" }}
          >
            {Math.max(comment.like - comment.dislike, 0)}
          </Typography>
        </Box>
      </CardActions>
    </Card>
  );
}
