"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardActions from "@mui/material/CardActions";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { alpha } from "@mui/material/styles";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import ThumbUpIcon from "@mui/icons-material/ThumbUp";
import ThumbUpOutlinedIcon from "@mui/icons-material/ThumbUpOutlined";
import ThumbDownIcon from "@mui/icons-material/ThumbDown";
import ThumbDownOutlinedIcon from "@mui/icons-material/ThumbDownOutlined";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutlined";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import UpdateIcon from "@mui/icons-material/Update";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";

import type { FeedCommentItem, FeedFreshnessTag } from "@/types";
import {
  getInstituteColor,
  getJudgeInfo,
  judgeItems,
} from "@/constants";
import {
  averageScore,
  getUserDisplayName,
  semesterToReadable,
  timeAgo,
} from "@/utils";
import api from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useSnackbar } from "@/contexts/SnackbarContext";
import UserAvatar from "@/components/user/UserAvatar";
import SmartMarkdown from "@/components/mdx/SmartMarkdown";

interface FeedCommentCardProps {
  item: FeedCommentItem;
}

const FRESHNESS_BADGE: Record<
  FeedFreshnessTag,
  { label: string; color: "success" | "info" | "warning" | "default"; variant: "filled" | "outlined" }
> = {
  recent_semester: { label: "近期实测", color: "success", variant: "outlined" },
  author_updated: { label: "作者追评更新", color: "info", variant: "outlined" },
  classic_gem: { label: "历年神评 · 近期在开", color: "warning", variant: "outlined" },
  historical: { label: "历史参考", color: "default", variant: "outlined" },
};

export default function FeedCommentCard({ item }: FeedCommentCardProps) {
  const { isLogin } = useAuth();
  const showSnackbar = useSnackbar();

  const [likeStatus, setLikeStatus] = useState(item.like_status);
  const [likeCount, setLikeCount] = useState(item.like);
  const [dislikeCount, setDislikeCount] = useState(item.dislike);
  const [expanded, setExpanded] = useState(false);

  const instColor = getInstituteColor(item.course.institute);
  const displayName = getUserDisplayName(item.user, item.is_anonymous);
  const avg = averageScore(item.score);
  const freshness = FRESHNESS_BADGE[item.freshness_tag];
  const isLongContent = (item.content?.length ?? 0) > 220;

  const handleVote = useCallback(
    async (targetStatus: 1 | 2) => {
      if (!isLogin) {
        showSnackbar("请先登录后再互动", "warning");
        return;
      }

      const nextStatus = likeStatus === targetStatus ? 0 : targetStatus;
      try {
        await api.post("/v1/comment/like", {
          id: item.id,
          status: nextStatus,
        });

        let likeDelta = 0;
        let dislikeDelta = 0;
        if (likeStatus === 1) likeDelta -= 1;
        if (likeStatus === 2) dislikeDelta -= 1;
        if (nextStatus === 1) likeDelta += 1;
        if (nextStatus === 2) dislikeDelta += 1;

        setLikeStatus(nextStatus);
        setLikeCount((c) => Math.max(0, c + likeDelta));
        setDislikeCount((c) => Math.max(0, c + dislikeDelta));
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { msg?: string } } })?.response?.data
            ?.msg ?? "操作失败";
        showSnackbar(msg, "error");
      }
    },
    [isLogin, item.id, likeStatus, showSnackbar],
  );

  return (
    <Card
      variant="outlined"
      sx={{
        mb: 2,
        transition: "border-color 0.2s ease",
        "&:hover": { borderColor: "primary.main" },
      }}
    >
      <CardContent sx={{ pb: 1.25 }}>
        {/* Top row: Course identity + Freshness badge + timestamp */}
        <Box
          sx={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 1.5,
            flexWrap: "wrap",
            mb: 1.25,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
            <UserAvatar
              userProfile={item.user}
              size={38}
              sx={{ borderRadius: 1, flexShrink: 0 }}
            />
            <Box sx={{ minWidth: 0 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                <ButtonBase
                  component={Link}
                  href={`/course/${item.course.id}`}
                  sx={{ borderRadius: 0.5, textAlign: "left" }}
                >
                  <Typography
                    variant="subtitle1"
                    sx={{
                      fontWeight: 800,
                      lineHeight: 1.25,
                      "&:hover": { color: "primary.main" },
                    }}
                  >
                    {item.course.name}
                  </Typography>
                </ButtonBase>
                <Chip
                  label={item.course.code}
                  size="small"
                  sx={{
                    bgcolor: instColor,
                    color: "#fff",
                    fontSize: "0.68rem",
                    height: 19,
                    borderRadius: 0.75,
                    "& .MuiChip-label": { px: 0.7 },
                  }}
                />
                <Chip
                  size="small"
                  label={freshness.label}
                  color={freshness.color}
                  variant={freshness.variant}
                  icon={
                    item.freshness_tag === "classic_gem" ? (
                      <AutoAwesomeIcon sx={{ fontSize: 13 }} />
                    ) : item.freshness_tag === "author_updated" ? (
                      <UpdateIcon sx={{ fontSize: 13 }} />
                    ) : undefined
                  }
                  sx={{
                    height: 20,
                    fontSize: "0.68rem",
                    "& .MuiChip-label": { px: 0.7 },
                  }}
                />
              </Box>

              <Stack
                direction="row"
                spacing={1.25}
                sx={{
                  mt: 0.25,
                  alignItems: "center",
                  flexWrap: "wrap",
                  rowGap: 0.25,
                }}
              >
                <Typography variant="caption" color="text.secondary">
                  {displayName}
                </Typography>
                {item.semester > 0 && (
                  <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.35 }}>
                    <AccessTimeIcon sx={{ fontSize: 13, color: "text.secondary" }} />
                    <Typography variant="caption" color="text.secondary">
                      {semesterToReadable(item.semester)}
                    </Typography>
                  </Box>
                )}
                {item.group?.teachers?.length > 0 && (
                  <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.35 }}>
                    <SchoolOutlinedIcon sx={{ fontSize: 13, color: "text.secondary" }} />
                    <Typography variant="caption" color="text.secondary">
                      {item.group.teachers.map((t) => t.name).join("、")}
                    </Typography>
                  </Box>
                )}
              </Stack>
            </Box>
          </Box>

          <Box sx={{ textAlign: "right", flexShrink: 0 }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              {item.is_author_updated
                ? `更新于 ${timeAgo(item.update_time)}`
                : timeAgo(item.post_time)}
            </Typography>
            {avg > 0 && (
              <Typography
                variant="caption"
                sx={{ fontWeight: 700, color: "text.primary" }}
              >
                综合 {avg.toFixed(1)} / 5
              </Typography>
            )}
          </Box>
        </Box>

        {/* Compact 4-dimension score pills */}
        {item.score && item.score.length >= 4 && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mb: 1.25 }}>
            {judgeItems.map((label, idx) => {
              const info = getJudgeInfo(idx, item.score[idx]);
              return (
                <Chip
                  key={label}
                  size="small"
                  label={`${label} ${info.label}`}
                  sx={{
                    height: 21,
                    fontSize: "0.7rem",
                    bgcolor: alpha(info.color, 0.14),
                    color: info.color,
                    fontWeight: 600,
                    "& .MuiChip-label": { px: 0.8 },
                  }}
                />
              );
            })}
          </Box>
        )}

        {/* Title */}
        <Typography
          component={Link}
          href={`/course/${item.course.id}#comment-${item.id}`}
          variant="h6"
          sx={{
            display: "block",
            fontWeight: 700,
            fontSize: "1.05rem",
            mb: 0.75,
            color: "text.primary",
            textDecoration: "none",
            "&:hover": { color: "primary.main" },
          }}
        >
          {item.title || "无标题"}
        </Typography>

        {/* Markdown content with in-place expand/collapse */}
        {item.content && (
          <Box sx={{ position: "relative" }}>
            <Box
              sx={
                !expanded && isLongContent
                  ? {
                      maxHeight: 165,
                      overflow: "hidden",
                      maskImage:
                        "linear-gradient(to bottom, black 62%, transparent 100%)",
                      WebkitMaskImage:
                        "linear-gradient(to bottom, black 62%, transparent 100%)",
                    }
                  : undefined
              }
            >
              <SmartMarkdown content={item.content} noExpand />
            </Box>

            {isLongContent && (
              <Button
                size="small"
                onClick={() => setExpanded((prev) => !prev)}
                endIcon={expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                sx={{ mt: 0.5, px: 0.5, minHeight: 0 }}
              >
                {expanded ? "收起正文" : "展开全文"}
              </Button>
            )}
          </Box>
        )}

        {/* Reply preview snippet (brings community discussions to the surface!) */}
        {item.top_reply && (
          <Box
            component={Link}
            href={`/course/${item.course.id}#comment-${item.id}`}
            sx={{
              display: "block",
              mt: 1.5,
              px: 1.5,
              py: 1,
              borderRadius: 1,
              bgcolor: "action.hover",
              textDecoration: "none",
              color: "inherit",
              borderLeft: 3,
              borderColor: "primary.main",
              "&:hover": { bgcolor: "action.selected" },
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
              }}
            >
              <Typography
                variant="caption"
                sx={{ fontWeight: 700, color: "text.primary" }}
              >
                {item.top_reply.author_name} 参与讨论
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {timeAgo(item.top_reply.post_time)}
              </Typography>
            </Box>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                mt: 0.25,
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {item.top_reply.content}
            </Typography>
          </Box>
        )}
      </CardContent>

      {/* Interactive footer: inline vote + reply count + jump to course */}
      <CardActions
        sx={{
          px: 2,
          pt: 0,
          pb: 1.25,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
          <Tooltip title="觉得有用">
            <Button
              size="small"
              variant={likeStatus === 1 ? "contained" : "text"}
              color={likeStatus === 1 ? "primary" : "inherit"}
              disableElevation
              startIcon={
                likeStatus === 1 ? (
                  <ThumbUpIcon sx={{ fontSize: 15 }} />
                ) : (
                  <ThumbUpOutlinedIcon sx={{ fontSize: 15 }} />
                )
              }
              onClick={() => handleVote(1)}
              sx={{ minWidth: 0, px: 1.25, color: likeStatus === 1 ? undefined : "text.secondary" }}
            >
              有用 {likeCount > 0 ? likeCount : ""}
            </Button>
          </Tooltip>

          <Tooltip title="不太认同">
            <IconButton
              size="small"
              color={likeStatus === 2 ? "error" : "default"}
              onClick={() => handleVote(2)}
              aria-label="不太认同"
            >
              {likeStatus === 2 ? (
                <ThumbDownIcon sx={{ fontSize: 16 }} />
              ) : (
                <ThumbDownOutlinedIcon sx={{ fontSize: 16 }} />
              )}
            </IconButton>
          </Tooltip>
          {dislikeCount > 0 && (
            <Typography variant="caption" color="text.secondary" sx={{ mr: 1 }}>
              {dislikeCount}
            </Typography>
          )}

          <Button
            component={Link}
            href={`/course/${item.course.id}#comment-${item.id}`}
            size="small"
            color="inherit"
            startIcon={<ChatBubbleOutlineIcon sx={{ fontSize: 15 }} />}
            sx={{ color: "text.secondary", minWidth: 0, px: 1.25 }}
          >
            {item.reply_count > 0 ? `${item.reply_count} 条讨论` : "参与讨论"}
          </Button>
        </Stack>

        <Button
          component={Link}
          href={`/course/${item.course.id}#comment-${item.id}`}
          size="small"
        >
          进入课程页
        </Button>
      </CardActions>
    </Card>
  );
}
