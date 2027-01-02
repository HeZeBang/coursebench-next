"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardActions from "@mui/material/CardActions";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import {
  AccessTime,
  ChatBubbleOutlined,
  RateReviewOutlined,
  SchoolOutlined,
  SubtitlesOutlined,
  ThumbDown,
  ThumbDownAltOutlined,
  ThumbUp,
  ThumbUpAltOutlined,
  Update,
} from "@mui/icons-material";

import type { Comment } from "@/types";
import { getInstituteColor, gradingInfo, judgeItems } from "@/constants";
import { judgeToKey } from "@/constants/scores";
import { getUserDisplayName } from "@/utils";
import { semesterToReadable, timeAgo } from "@/utils/formatTime";
import api from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useSnackbar } from "@/contexts/SnackbarContext";
import { useLazyReplies } from "@/hooks";
import UserAvatar from "./UserAvatar";
import SmartMarkdown from "../mdx/SmartMarkdown";
import ReplyPreview from "../course/ReplyPreview";

export interface UserCommentCardBadge {
  label: string;
  color?: "primary" | "success" | "warning" | "info" | "default";
}

interface UserCommentCardProps {
  comment: Comment;
  /** Optional classification badge shown next to the course code chip (e.g. "近期实测") */
  badge?: UserCommentCardBadge;
  /** Show 4-dimension score chips matching CommentCard */
  showScores?: boolean;
  /** Allow SmartMarkdown's built-in expand/collapse button instead of noExpand */
  expandable?: boolean;
  /** Enable inline like/dislike buttons + ReplyPreview / ReplyDialog */
  enableInteractions?: boolean;
  /** Known reply count from feed API to avoid unnecessary preview fetches when 0 */
  replyCountHint?: number;
}

export default function UserCommentCard({
  comment,
  badge,
  showScores = false,
  expandable = false,
  enableInteractions = false,
  replyCountHint,
}: UserCommentCardProps) {
  const { isLogin, userProfile } = useAuth();
  const showSnackbar = useSnackbar();

  const [likeStatus, setLikeStatus] = useState(comment.like_status);
  const [likeCount, setLikeCount] = useState(comment.like);
  const [voting, setVoting] = useState(false);
  const [replyDialogOpen, setReplyDialogOpen] = useState(false);

  const shouldLazyFetchReplies =
    enableInteractions && (replyCountHint === undefined || replyCountHint > 0);
  const {
    ref: cardRef,
    data: replyData,
    isLoading: isRepliesLoading,
  } = useLazyReplies(comment.id, "hottest", false, shouldLazyFetchReplies);

  const instColor = getInstituteColor(comment.course.institute);
  const displayName = getUserDisplayName(comment.user, comment.is_anonymous);
  const isOwnComment = Boolean(userProfile && comment.user?.id === userProfile.id);

  const handleLike = useCallback(
    async (status: number) => {
      if (!isLogin) {
        showSnackbar("请先登录", "warning");
        return;
      }
      if (voting) return;

      const prevStatus = likeStatus;
      const prevCount = likeCount;
      const newStatus = prevStatus === status ? 0 : status;

      let countChange = 0;
      if (prevStatus === 1) countChange -= 1;
      if (newStatus === 1) countChange += 1;

      setVoting(true);
      setLikeStatus(newStatus);
      setLikeCount(Math.max(0, prevCount + countChange));

      try {
        await api.post("/v1/comment/like", {
          id: comment.id,
          status: newStatus,
        });
      } catch (err: unknown) {
        setLikeStatus(prevStatus);
        setLikeCount(prevCount);
        const msg =
          (err as { response?: { data?: { msg?: string } } })?.response?.data
            ?.msg ?? "操作失败";
        showSnackbar(msg, "error");
      } finally {
        setVoting(false);
      }
    },
    [comment.id, isLogin, voting, likeStatus, likeCount, showSnackbar],
  );

  const scoreChips = showScores
    ? comment.score?.map((s, i) => {
        const idx = Math.min(Math.max(Math.round(s), 1), 5) - 1;
        const color = gradingInfo.color[idx] ?? "#B0B0B0";
        const label = gradingInfo[judgeToKey[judgeItems[i]]]?.[idx] ?? "";
        return (
          <Box
            key={judgeItems[i]}
            sx={{ display: "flex", mr: 1, alignItems: "baseline" }}
          >
            <Typography variant="caption" color="textSecondary" sx={{ mr: 0.5 }}>
              {judgeItems[i]}
            </Typography>
            <Chip
              label={label}
              size="small"
              sx={{ bgcolor: color, color: "#fff", fontSize: "0.7rem", height: 15 }}
            />
          </Box>
        );
      })
    : null;

  const displayReplyCount =
    replyData?.data?.total_count ??
    (replyCountHint && replyCountHint > 0 ? replyCountHint : "");

  return (
    <Card ref={cardRef} variant="outlined" sx={{ mb: 2 }}>
      <CardContent sx={enableInteractions ? { pb: 1.5 } : undefined}>
        {/* Header */}
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 1,
          }}
        >
          <Box
            sx={{
              display: "flex",
              gap: 1,
              alignItems: "center",
            }}
          >
            <UserAvatar
              userProfile={comment.user}
              size={40}
              sx={{ borderRadius: 1 }}
            />
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                gap: 0.1,
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  gap: 0.5,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <ButtonBase
                  component={Link}
                  href={`/course/${comment.course.id}`}
                  sx={{ mx: -0.5, pb: 0.3, px: 0.5, borderRadius: 0.5 }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      gap: 0.5,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <Typography sx={{ fontWeight: 800 }} color="textSecondary">
                      {comment.course.name}
                    </Typography>
                    <Chip
                      label={comment.course.code}
                      size="small"
                      sx={{
                        backgroundColor: instColor,
                        color: "white",
                        fontSize: "0.65rem",
                        height: "1rem",
                        borderRadius: 0.8,
                        "& .MuiChip-label": {
                          px: 0.5,
                        },
                      }}
                    />
                  </Box>
                </ButtonBase>
                {badge && (
                  <Chip
                    label={badge.label}
                    size="small"
                    color={badge.color ?? "default"}
                    variant="outlined"
                    sx={{
                      fontSize: "0.65rem",
                      height: "1.15rem",
                      borderRadius: 0.8,
                      "& .MuiChip-label": {
                        px: 0.6,
                      },
                    }}
                  />
                )}
              </Box>
              <Typography variant="caption" color="textSecondary">
                {displayName}
              </Typography>
            </Box>
          </Box>

          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              flexGrow: "1",
              alignItems: "end",
              gap: 0.1,
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center" }}>
              <Update sx={{ height: 14, mt: 0.1 }} />
              <Typography variant="caption" color="textSecondary">
                {timeAgo(comment.update_time)}
              </Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center" }}>
              <RateReviewOutlined sx={{ height: 14, mt: 0.1 }} />
              <Typography variant="caption" color="textSecondary">
                {timeAgo(comment.post_time)}
              </Typography>
            </Box>
          </Box>
        </Box>

        {/* Title & metadata */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 1,
          }}
        >
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Typography sx={{ fontWeight: 600 }} variant="h5">
              <SubtitlesOutlined
                sx={{ mr: 1, display: "inline-block", mb: 0.5 }}
              />
              {comment.title || "无标题"}
            </Typography>

            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
              {comment.semester > 0 && (
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >
                  <AccessTime
                    sx={{ height: 16, width: 16, mt: 0.2, mr: 0.5 }}
                  />
                  <Typography variant="body2" color="textSecondary">
                    {semesterToReadable(comment.semester)}
                  </Typography>
                </Box>
              )}

              {comment.group.teachers.length > 0 && (
                <Box sx={{ display: "flex", alignItems: "center" }}>
                  <SchoolOutlined
                    sx={{ height: 16, width: 16, mt: 0.2, mr: 0.5 }}
                  />
                  <Typography variant="body2" color="textSecondary">
                    {comment.group.teachers.map((e) => e.name).join(" ")}
                  </Typography>
                </Box>
              )}
            </Box>

            {scoreChips && scoreChips.length > 0 && (
              <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
                {scoreChips}
              </Box>
            )}
          </Box>
        </Box>

        {/* Content */}
        {comment.content && (
          <SmartMarkdown content={comment.content} noExpand={!expandable} />
        )}

        {/* Interactive actions + ReplyPreview matching CommentCard.tsx */}
        {enableInteractions && (
          <>
            <Divider sx={{ mx: -2, mt: 1.5 }} />
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                mt: 1.5,
                flexWrap: "wrap",
              }}
            >
              <Button
                variant={likeStatus === 1 ? "contained" : "outlined"}
                onClick={() => handleLike(1)}
                startIcon={
                  likeStatus === 1 ? <ThumbUp /> : <ThumbUpAltOutlined />
                }
                size="small"
                disabled={!isLogin || isOwnComment || voting}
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
                disabled={!isLogin || isOwnComment || voting}
                disableElevation
              >
                反对
              </Button>
              <Button
                variant="text"
                size="small"
                startIcon={<ChatBubbleOutlined />}
                onClick={() => setReplyDialogOpen(true)}
                disableElevation
                sx={{ textTransform: "none" }}
                loading={isRepliesLoading}
              >
                {displayReplyCount}
              </Button>

              <Box sx={{ flex: 1 }} />

              <Button
                component={Link}
                href={`/course/${comment.course.id}#comment-${comment.id}`}
                size="small"
              >
                阅读更多
              </Button>
            </Box>

            <ReplyPreview
              commentId={comment.id}
              data={replyData}
              isLoading={isRepliesLoading}
              dialogOpen={replyDialogOpen}
              setDialogOpen={setReplyDialogOpen}
            />
          </>
        )}
      </CardContent>

      {!enableInteractions && (
        <CardActions sx={{ mt: expandable ? 0 : -5 }}>
          <Button
            component={Link}
            href={`/course/${comment.course.id}#comment-${comment.id}`}
          >
            阅读更多
          </Button>
          <Box sx={{ flex: "1" }} />
          <Stack direction="row" sx={{ pr: 1 }} spacing={2}>
            <Box>
              <ThumbUp
                fontSize="small"
                sx={{ height: 16, width: 16, color: "text.secondary", mr: 1 }}
              />
              <Typography variant="caption">
                {Math.max(comment.like - comment.dislike, 0)}
              </Typography>
            </Box>
          </Stack>
        </CardActions>
      )}
    </Card>
  );
}
