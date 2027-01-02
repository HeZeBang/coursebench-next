"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardActions from "@mui/material/CardActions";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import ThumbUpIcon from "@mui/icons-material/ThumbUp";
import ThumbUpOutlinedIcon from "@mui/icons-material/ThumbUpOutlined";
import ThumbDownIcon from "@mui/icons-material/ThumbDown";
import ThumbDownOutlinedIcon from "@mui/icons-material/ThumbDownOutlined";
import ChatBubbleOutlinedIcon from "@mui/icons-material/ChatBubbleOutlined";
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
import ReplyDialog from "@/components/course/ReplySection";

interface FeedCommentCardProps {
  item: FeedCommentItem;
}

const COLLAPSE_HEIGHT_PX = 180;

const FRESHNESS_LABEL: Record<FeedFreshnessTag, string> = {
  recent_semester: "近期实测",
  author_updated: "追评更新",
  classic_gem: "历年神评 · 近期在开",
  historical: "历史参考",
};

export default function FeedCommentCard({ item }: FeedCommentCardProps) {
  const { isLogin } = useAuth();
  const showSnackbar = useSnackbar();

  const [likeStatus, setLikeStatus] = useState(item.like_status);
  const [likeCount, setLikeCount] = useState(item.like);
  const [dislikeCount, setDislikeCount] = useState(item.dislike);
  const [voting, setVoting] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);

  const contentRef = useRef<HTMLDivElement>(null);

  // Measure actual rendered height instead of guessing by character count
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const measure = () => {
      setIsOverflowing(el.scrollHeight > COLLAPSE_HEIGHT_PX + 12);
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [item.content]);

  const instColor = getInstituteColor(item.course.institute);
  const displayName = getUserDisplayName(item.user, item.is_anonymous);
  const avg = averageScore(item.score);

  const handleVote = useCallback(
    async (targetStatus: 1 | 2) => {
      if (!isLogin) {
        showSnackbar("请先登录后再互动", "warning");
        return;
      }
      if (voting) return;

      const prevStatus = likeStatus;
      const prevLike = likeCount;
      const prevDislike = dislikeCount;
      const nextStatus = prevStatus === targetStatus ? 0 : targetStatus;

      let likeDelta = 0;
      let dislikeDelta = 0;
      if (prevStatus === 1) likeDelta -= 1;
      if (prevStatus === 2) dislikeDelta -= 1;
      if (nextStatus === 1) likeDelta += 1;
      if (nextStatus === 2) dislikeDelta += 1;

      // Optimistic update with rollback on error
      setVoting(true);
      setLikeStatus(nextStatus);
      setLikeCount(Math.max(0, prevLike + likeDelta));
      setDislikeCount(Math.max(0, prevDislike + dislikeDelta));

      try {
        await api.post("/v1/comment/like", {
          id: item.id,
          status: nextStatus,
        });
      } catch (err: unknown) {
        setLikeStatus(prevStatus);
        setLikeCount(prevLike);
        setDislikeCount(prevDislike);
        const msg =
          (err as { response?: { data?: { msg?: string } } })?.response?.data
            ?.msg ?? "操作失败";
        showSnackbar(msg, "error");
      } finally {
        setVoting(false);
      }
    },
    [isLogin, voting, likeStatus, likeCount, dislikeCount, item.id, showSnackbar],
  );

  return (
    <Card sx={{ mb: 2 }}>
      <CardContent sx={{ pb: 1.5 }}>
        {/* Header: matches CourseBench MD2 CommentCard / UserCommentCard rhythm */}
        <Box
          sx={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 1.5,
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
                      fontWeight: 600,
                      lineHeight: 1.3,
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
                    height: 18,
                    borderRadius: 0.75,
                    "& .MuiChip-label": { px: 0.65 },
                  }}
                />
              </Box>

              <Stack
                direction="row"
                spacing={1}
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
                  <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.3 }}>
                    <AccessTimeIcon sx={{ fontSize: 13, color: "text.secondary" }} />
                    <Typography variant="caption" color="text.secondary">
                      {semesterToReadable(item.semester)}
                    </Typography>
                  </Box>
                )}
                {item.group?.teachers?.length > 0 && (
                  <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.3 }}>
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
            <Typography
              variant="caption"
              color={
                item.freshness_tag === "recent_semester"
                  ? "success.main"
                  : item.freshness_tag === "author_updated"
                    ? "primary.main"
                    : item.freshness_tag === "classic_gem"
                      ? "warning.dark"
                      : "text.secondary"
              }
              sx={{ display: "block", fontWeight: 600 }}
            >
              {FRESHNESS_LABEL[item.freshness_tag]}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              {item.is_author_updated
                ? `更新于 ${timeAgo(item.update_time)}`
                : timeAgo(item.post_time)}
            </Typography>
          </Box>
        </Box>

        {/* Title */}
        <Typography
          component={Link}
          href={`/course/${item.course.id}#comment-${item.id}`}
          variant="h6"
          sx={{
            display: "block",
            fontSize: "1.05rem",
            mb: 0.75,
            color: "text.primary",
            textDecoration: "none",
            "&:hover": { color: "primary.main" },
          }}
        >
          {item.title || "无标题"}
        </Typography>

        {/* CourseBench signature 4-dimension score strip (matching CommentCard.tsx) */}
        {item.score && item.score.length >= 4 && (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              columnGap: 1.5,
              rowGap: 0.5,
              mb: 1.25,
            }}
          >
            {judgeItems.map((label, idx) => {
              const info = getJudgeInfo(idx, item.score[idx]);
              return (
                <Box
                  key={label}
                  sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}
                >
                  <Typography variant="caption" color="text.secondary">
                    {label}
                  </Typography>
                  <Chip
                    label={info.label}
                    size="small"
                    sx={{
                      bgcolor: info.color,
                      color: "#fff",
                      fontSize: "0.68rem",
                      height: 17,
                      borderRadius: 0.75,
                      "& .MuiChip-label": { px: 0.6 },
                    }}
                  />
                </Box>
              );
            })}
            {avg > 0 && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ ml: "auto", fontWeight: 600 }}
              >
                综合 {avg.toFixed(1)} / 5
              </Typography>
            )}
          </Box>
        )}

        {/* Markdown content with real measured height collapse */}
        {item.content && (
          <Box>
            <Box
              ref={contentRef}
              sx={
                !expanded && isOverflowing
                  ? {
                      maxHeight: COLLAPSE_HEIGHT_PX,
                      overflow: "hidden",
                      maskImage:
                        "linear-gradient(to bottom, black 68%, transparent 100%)",
                      WebkitMaskImage:
                        "linear-gradient(to bottom, black 68%, transparent 100%)",
                    }
                  : undefined
              }
            >
              <SmartMarkdown content={item.content} noExpand />
            </Box>

            {isOverflowing && (
              <Button
                size="small"
                onClick={() => setExpanded((prev) => !prev)}
                endIcon={expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                sx={{ mt: 0.5, px: 0.5, minHeight: 0 }}
              >
                {expanded ? "收起" : "展开全文"}
              </Button>
            )}
          </Box>
        )}

        {/* Inline reply preview: clicking opens ReplyDialog in-place without leaving /feed */}
        {item.top_reply && (
          <ButtonBase
            onClick={() => setReplyOpen(true)}
            sx={{
              display: "block",
              width: "100%",
              textAlign: "left",
              mt: 1.5,
              px: 1.5,
              py: 1,
              borderRadius: 1,
              bgcolor: "action.hover",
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
              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                {item.top_reply.author_name} 回复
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
          </ButtonBase>
        )}
      </CardContent>

      <Divider />

      {/* MD2 CardActions: optimistic vote + inline reply dialog + jump to course */}
      <CardActions
        sx={{
          px: 1.5,
          py: 0.75,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
        }}
      >
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
          <Tooltip title="有用">
            <Button
              size="small"
              color={likeStatus === 1 ? "primary" : "inherit"}
              disabled={voting}
              startIcon={
                likeStatus === 1 ? (
                  <ThumbUpIcon sx={{ fontSize: 16 }} />
                ) : (
                  <ThumbUpOutlinedIcon sx={{ fontSize: 16 }} />
                )
              }
              onClick={() => handleVote(1)}
              sx={{
                minWidth: 0,
                px: 1,
                color: likeStatus === 1 ? "primary.main" : "text.secondary",
                fontWeight: likeStatus === 1 ? 600 : 500,
              }}
            >
              {likeCount > 0 ? likeCount : "有用"}
            </Button>
          </Tooltip>

          <Tooltip title="不太认同">
            <IconButton
              size="small"
              disabled={voting}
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
            <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>
              {dislikeCount}
            </Typography>
          )}

          <Button
            size="small"
            color="inherit"
            startIcon={<ChatBubbleOutlinedIcon sx={{ fontSize: 15 }} />}
            onClick={() => setReplyOpen(true)}
            sx={{ color: "text.secondary", minWidth: 0, px: 1 }}
          >
            {item.reply_count > 0 ? `${item.reply_count} 条讨论` : "讨论"}
          </Button>
        </Stack>

        <Button
          component={Link}
          href={`/course/${item.course.id}#comment-${item.id}`}
          size="small"
        >
          查看课程
        </Button>
      </CardActions>

      {/* In-place ReplyDialog so users never lose scroll position in /feed */}
      <ReplyDialog
        open={replyOpen}
        onClose={() => setReplyOpen(false)}
        commentId={item.id}
      />
    </Card>
  );
}
