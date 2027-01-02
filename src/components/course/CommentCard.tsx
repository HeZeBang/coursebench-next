"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardActions from "@mui/material/CardActions";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Collapse from "@mui/material/Collapse";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import MuiLink from "@mui/material/Link";
import Tooltip from "@mui/material/Tooltip";
import ThumbUpIcon from "@mui/icons-material/ThumbUp";
import ThumbUpAltOutlined from "@mui/icons-material/ThumbUpAltOutlined";
import ThumbDown from "@mui/icons-material/ThumbDown";
import ThumbDownAltOutlined from "@mui/icons-material/ThumbDownAltOutlined";
import ChatBubbleOutlined from "@mui/icons-material/ChatBubbleOutlined";
import AccessTime from "@mui/icons-material/AccessTime";
import RateReviewOutlined from "@mui/icons-material/RateReviewOutlined";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import Share from "@mui/icons-material/Share";
import Update from "@mui/icons-material/Update";

import type { Comment } from "@/types";
import {
  gradingInfo,
  judgeItems,
  getContrastTextColor,
} from "@/constants";
import { judgeToKey } from "@/constants/scores";
import { gradeEnum } from "@/constants/info";
import { getUserDisplayName, timeAgo, unixToReadable } from "@/utils";
import { semesterToReadable } from "@/utils/formatTime";
import api from "@/lib/api";
import { useSnackbar } from "@/contexts/SnackbarContext";
import { useAuth } from "@/contexts/AuthContext";
import { useLazyReplies } from "@/hooks";
import SmartMarkdown from "@/components/mdx/SmartMarkdown";
import UserAvatar from "../user/UserAvatar";
import ReplyPreview from "./ReplyPreview";

interface CommentCardProps {
  comment: Comment;
}

export default function CommentCard({ comment }: CommentCardProps) {
  const { isLogin, userProfile } = useAuth();
  const showSnackbar = useSnackbar();
  const [likeStatus, setLikeStatus] = useState(comment.like_status);
  const [likeCount, setLikeCount] = useState(comment.like);
  const [expanded, setExpanded] = useState(!comment.is_fold);
  const [commentOpen, setCommentOpen] = useState(false);
  const {
    ref: cardRef,
    data: commentData,
    isLoading: isCommentLoading,
  } = useLazyReplies(comment.id, "hottest", false);

  const handleLike = useCallback(
    async (status: number) => {
      if (!isLogin) {
        showSnackbar("请先登录", "warning");
        return;
      }

      const newStatus = likeStatus === status ? 0 : status;

      try {
        await api.post("/v1/comment/like", {
          id: comment.id,
          status: newStatus,
        });

        let countChange = 0;
        if (likeStatus === 1) countChange = -1;
        if (newStatus === 1) countChange = 1;

        setLikeStatus(newStatus);
        setLikeCount((c) => c + countChange);
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { msg?: string } } })?.response?.data
            ?.msg ?? "操作失败";
        showSnackbar(msg, "error");
      }
    },
    [comment.id, likeStatus, isLogin, showSnackbar],
  );

  const displayName = getUserDisplayName(comment.user, comment.is_anonymous);
  const userMeta = [
    comment.user?.year ? `${comment.user.year} 级` : null,
    comment.user?.grade ? gradeEnum[comment.user.grade] : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const scoreChips = comment.score?.map((s, i) => {
    const idx = Math.round(s) - 1;
    const color = gradingInfo.color[idx] ?? "#757575";
    const label = gradingInfo[judgeToKey[judgeItems[i]]][idx] ?? "";
    return (
      <Box
        key={judgeItems[i]}
        sx={{ display: "flex", alignItems: "center", gap: 0.5, mr: 1 }}
      >
        <Typography variant="caption" color="text.secondary">
          {judgeItems[i]}
        </Typography>
        <Chip
          label={label}
          size="small"
          sx={{
            bgcolor: color,
            color: getContrastTextColor(color),
            fontSize: "0.7rem",
            height: 20,
            "& .MuiChip-label": { px: 0.75 },
          }}
        />
      </Box>
    );
  });

  if (comment.is_covered) {
    return (
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Alert severity="error">
            由于违反
            <MuiLink
              component={Link}
              href="/terms-of-service"
              sx={{ cursor: "pointer" }}
            >
              相关社区规定
            </MuiLink>
            ，该评论已被隐藏
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const isEdited =
    comment.update_time && comment.update_time !== comment.post_time;

  return (
    <Card ref={cardRef} id={`comment-${comment.id}`} sx={{ mb: 2 }}>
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
          <Box sx={{ display: "flex", gap: 1.25, alignItems: "center" }}>
            {comment.user && !comment.is_anonymous ? (
              <ButtonBase
                component={Link}
                href={`/user/${comment.user.id}`}
                sx={{ borderRadius: "50%" }}
              >
                <UserAvatar userProfile={comment.user} size={40} />
              </ButtonBase>
            ) : (
              <UserAvatar userProfile={null} size={40} />
            )}

            <Box sx={{ display: "flex", flexDirection: "column" }}>
              <Typography
                variant="subtitle2"
                color="text.primary"
                sx={{ fontWeight: 500, lineHeight: 1.3 }}
              >
                {comment.user && !comment.is_anonymous ? (
                  <MuiLink
                    component={Link}
                    href={`/user/${comment.user.id}`}
                    color="inherit"
                    underline="hover"
                  >
                    {displayName}
                  </MuiLink>
                ) : (
                  displayName
                )}
              </Typography>

              {userMeta && (
                <Typography variant="caption" color="text.secondary">
                  {userMeta}
                </Typography>
              )}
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

        {/* Content */}
        <Collapse in={expanded}>
          <Box sx={{ mb: 1.5 }}>
            <Typography
              variant="h6"
              sx={{ fontSize: "1.1rem", fontWeight: 500, mb: 0.75 }}
            >
              {comment.title || "无标题"}
            </Typography>

            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mb: 1 }}>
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

            {/* Score chips */}
            {scoreChips && scoreChips.length > 0 && (
              <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mb: 1.5 }}>
                {scoreChips}
              </Box>
            )}
          </Box>

          {/* Markdown body */}
          {comment.content && <SmartMarkdown content={comment.content} />}
        </Collapse>

        {comment.is_fold && (
          <Alert sx={{ mt: 1 }} severity="warning">
            此评论可能包含违反
            <MuiLink
              component={Link}
              href="/terms-of-service"
              sx={{ cursor: "pointer" }}
            >
              相关社区规定
            </MuiLink>
            的内容而被折叠，
            <MuiLink
              component="button"
              variant="body2"
              onClick={() => setExpanded(!expanded)}
              sx={{ cursor: "pointer", verticalAlign: "baseline" }}
            >
              点击{expanded ? "收起" : "展开"}
            </MuiLink>
          </Alert>
        )}

        {/* Reply preview */}
        <ReplyPreview
          commentId={comment.id}
          data={commentData}
          isLoading={isCommentLoading}
          dialogOpen={commentOpen}
          setDialogOpen={setCommentOpen}
        />
      </CardContent>

      <Divider />

      {/* Actions */}
      <CardActions sx={{ px: 2, py: 1, gap: 0.5, flexWrap: "wrap" }}>
        <Button
          variant={likeStatus === 1 ? "contained" : "outlined"}
          onClick={() => handleLike(1)}
          startIcon={
            likeStatus === 1 ? <ThumbUpIcon /> : <ThumbUpAltOutlined />
          }
          size="small"
          disabled={!isLogin || userProfile?.id === comment.user?.id}
          disableElevation
        >
          赞同 {likeCount}
        </Button>
        <Button
          variant={likeStatus === 2 ? "contained" : "outlined"}
          onClick={() => handleLike(2)}
          startIcon={
            likeStatus === 2 ? <ThumbDown /> : <ThumbDownAltOutlined />
          }
          size="small"
          disabled={!isLogin || userProfile?.id === comment.user?.id}
          disableElevation
        >
          反对
        </Button>

        <Button
          variant="text"
          size="small"
          startIcon={<ChatBubbleOutlined />}
          onClick={() => setCommentOpen(true)}
          loading={isCommentLoading}
        >
          回复{commentData?.data.total_count ? ` (${commentData.data.total_count})` : ""}
        </Button>

        <Box sx={{ flexGrow: 1 }} />

        <Tooltip title="复制评论链接">
          <IconButton
            aria-label="复制评论链接"
            size="small"
            onClick={() => {
              navigator.clipboard
                .writeText(
                  `${window.location.origin}/course/${comment.course.id}#comment-${comment.id}`,
                )
                .then(() => {
                  showSnackbar("评论链接已复制到剪贴板", "success");
                })
                .catch(() => {
                  showSnackbar("复制链接失败，请手动复制", "error");
                });
            }}
          >
            <Share fontSize="small" />
          </IconButton>
        </Tooltip>
      </CardActions>
    </Card>
  );
}
