"use client";

import { Dispatch, SetStateAction } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";

import type { ApiResponse, ReplyListData } from "@/types";
import { unixToReadable, getUserDisplayName } from "@/utils";
import UserAvatar from "../user/UserAvatar";
import ReplyDialog from "./ReplySection";

interface ReplyPreviewProps {
  commentId: number;
  dialogOpen: boolean;
  setDialogOpen: Dispatch<SetStateAction<boolean>>;
  data: ApiResponse<ReplyListData> | undefined;
  isLoading: boolean;
}

/** Max number of featured replies to show inline */
const PREVIEW_COUNT = 3;

/**
 * Lightweight inline preview shown inside CommentCard.
 * Displays reply count + a few featured replies.
 * Clicking opens the full ReplyDialog.
 */
export default function ReplyPreview({
  data,
  isLoading,
  commentId,
  dialogOpen,
  setDialogOpen,
}: ReplyPreviewProps) {
  const replyData = data?.data;
  const featured = replyData?.replies ?? [];
  const totalCount = replyData?.total_count ?? 0;

  const previewReplies = featured.slice(0, PREVIEW_COUNT);

  return (
    <>
      {!isLoading && previewReplies.length > 0 && (
        <Box
          onClick={() => setDialogOpen(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setDialogOpen(true);
            }
          }}
          sx={{
            mt: 1.5,
            p: 1.5,
            bgcolor: "action.hover",
            borderRadius: 1,
            cursor: "pointer",
            "&:hover": { bgcolor: "action.selected" },
            transition: "background-color 0.2s",
          }}
        >
          {previewReplies.map((reply, idx) => (
            <Box key={reply.id}>
              <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                <UserAvatar
                  userProfile={reply.is_anonymous ? null : reply.user}
                  size={24}
                  sx={{ mt: 0.25, flexShrink: 0 }}
                />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography
                    variant="caption"
                    component="span"
                    color="text.primary"
                    sx={{ fontWeight: 500 }}
                  >
                    {getUserDisplayName(reply.user, reply.is_anonymous)}
                  </Typography>
                  {reply.reply_to && (
                    <Typography
                      variant="caption"
                      component="span"
                      color="text.secondary"
                      sx={{ ml: 0.5 }}
                    >
                      回复{" "}
                      {getUserDisplayName(
                        reply.reply_to.user,
                        reply.reply_to.user?.is_anonymous,
                      )}
                    </Typography>
                  )}
                  <Typography
                    variant="caption"
                    component="span"
                    color="text.secondary"
                    sx={{ ml: 0.5 }}
                  >
                    · {unixToReadable(reply.post_time)}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.primary"
                    sx={{
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {reply.content}
                  </Typography>
                </Box>
              </Box>
              {idx < previewReplies.length - 1 && <Divider sx={{ my: 0.75 }} />}
            </Box>
          ))}

          {totalCount > PREVIEW_COUNT && (
            <Typography
              variant="caption"
              color="primary"
              sx={{ mt: 1, display: "block", fontWeight: 500 }}
            >
              查看全部 {totalCount} 条回复
            </Typography>
          )}
        </Box>
      )}

      <ReplyDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        commentId={commentId}
      />
    </>
  );
}
