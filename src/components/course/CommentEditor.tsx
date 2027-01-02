"use client";

import { useState, useCallback, useEffect } from "react";
import Button from "@mui/material/Button";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import Slider from "@mui/material/Slider";
import Switch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import IconButton from "@mui/material/IconButton";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DeleteIcon from "@mui/icons-material/Delete";

import {
  judgeItems,
  gradingInfo,
  gradingEmojis,
  termItems,
  rawYearItems,
} from "@/constants";
import { useSnackbar } from "@/contexts/SnackbarContext";
import api from "@/lib/api";
import type { CourseGroup, Comment } from "@/types";
import MarkdownRenderer from "@/components/mdx/MarkdownRenderer";
import { Grid } from "@mui/material";
import UserAvatar from "../user/UserAvatar";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Pure editor form — renders DialogTitle + DialogContent + DialogActions.
 * Must be placed inside a MUI `<Dialog>`.
 */
interface CommentEditorProps {
  courseId: number;
  groups: CourseGroup[];
  /** If provided, the editor is in "edit" mode */
  existingComment?: Comment;
  onSuccess: () => void;
  /** Close the parent dialog */
  onClose: () => void;
  /** If provided, renders a back arrow to return to "my comments" list */
  onBack?: () => void;
}

export default function CommentEditor({
  courseId,
  groups,
  existingComment,
  onSuccess,
  onClose,
  onBack,
}: CommentEditorProps) {
  const showSnackbar = useSnackbar();

  const [loading, setLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState(0); // 0: edit, 1: preview

  // Form fields
  const [title, setTitle] = useState(existingComment?.title ?? "");
  const [content, setContent] = useState(existingComment?.content ?? "");
  const [scores, setScores] = useState<number[]>(
    existingComment?.score ?? [3, 3, 3, 3],
  );
  const [groupId, setGroupId] = useState<number | "">(
    existingComment?.group?.id ?? (groups.length === 1 ? groups[0].id : ""),
  );
  const [year, setYear] = useState(
    existingComment?.semester
      ? String(Math.floor(existingComment.semester / 100))
      : "",
  );
  const [semester, setSemester] = useState(
    existingComment?.semester
      ? String(existingComment.semester % 100).padStart(2, "0")
      : "",
  );

  const { userProfile } = useAuth();

  const [isAnonymous, setIsAnonymous] = useState(
    existingComment?.is_anonymous ?? false,
  );

  // Reset form when switching between edit targets
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resync the form when the edit target changes
    setTitle(existingComment?.title ?? "");
    setContent(existingComment?.content ?? "");
    setScores(existingComment?.score ?? [3, 3, 3, 3]);
    setGroupId(
      existingComment?.group?.id ?? (groups.length === 1 ? groups[0].id : ""),
    );
    setYear(
      existingComment?.semester
        ? String(Math.floor(existingComment.semester / 100))
        : "",
    );
    setSemester(
      existingComment?.semester
        ? String(existingComment.semester % 100).padStart(2, "0")
        : "",
    );
    setIsAnonymous(existingComment?.is_anonymous ?? false);
    setError("");
    setSubmitted(false);
    setConfirmDelete(false);
    setTab(0);
  }, [existingComment, groups]);

  const handleScoreChange = useCallback(
    (index: number, value: number) => {
      const newScores = [...scores];
      newScores[index] = value;
      setScores(newScores);
    },
    [scores],
  );

  const handleSubmit = useCallback(async () => {
    setSubmitted(true);
    if (!title.trim() || groupId === "" || year === "" || semester === "") {
      setError("请填写标题、教师、修读年份与学期");
      return;
    }
    if (!content.trim()) {
      setError("请输入评价内容");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const endpoint = existingComment
        ? "/v1/comment/update"
        : "/v1/comment/post";
      const semesterValue =
        year && semester ? Number(year) * 100 + Number(semester) : 0;

      // Match backend API signature
      const payload = existingComment
        ? {
            id: existingComment.id,
            title: title.trim(),
            content,
            semester: semesterValue,
            is_anonymous: isAnonymous,
            scores: scores,
            student_score_ranking: 2, // Default value, not yet supported
          }
        : {
            group: groupId,
            title: title.trim(),
            content,
            semester: semesterValue,
            is_anonymous: isAnonymous,
            scores: scores,
            student_score_ranking: 2, // Default value, not yet supported
          };

      await api.post(endpoint, payload);
      showSnackbar(existingComment ? "评价已更新" : "评价发布成功", "success");
      onSuccess();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { msg?: string } } })?.response?.data
          ?.msg ?? "操作失败";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [
    content,
    groupId,
    existingComment,
    title,
    scores,
    year,
    semester,
    isAnonymous,
    showSnackbar,
    onSuccess,
  ]);

  const handleDelete = useCallback(async () => {
    if (!existingComment) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleteLoading(true);
    setError("");
    try {
      await api.post("/v1/comment/delete", { id: existingComment.id });
      showSnackbar("评价已删除", "success");
      onSuccess();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { msg?: string } } })?.response?.data
          ?.msg ?? "删除失败";
      setError(msg);
    } finally {
      setDeleteLoading(false);
    }
  }, [existingComment, confirmDelete, showSnackbar, onSuccess]);

  return (
    <>
      <DialogTitle>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {onBack && (
            <IconButton size="small" onClick={onBack} edge="start" aria-label="返回">
              <ArrowBackIcon />
            </IconButton>
          )}
          {existingComment ? "编辑评价" : "写评价"}
        </Box>
      </DialogTitle>

      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box sx={{ display: "flex", gap: 2, alignItems: "center", mb: 2 }}>
          <UserAvatar
            userProfile={isAnonymous ? null : userProfile}
            size={40}
          />

          {/* Title */}
          <TextField
            fullWidth
            size="small"
            label="评价标题"
            required
            error={submitted && !title.trim()}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Box>

        {/* Teacher select + Year + Semester */}
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center", mb: 2 }}>
          <FormControl size="small" sx={{ minWidth: 160, flex: "1 1 160px" }}>
            <InputLabel required error={submitted && groupId === ""}>
              授课教师
            </InputLabel>
            <Select
              value={groupId}
              label="授课教师"
              onChange={(e) => setGroupId(Number(e.target.value))}
              disabled={!!existingComment}
              required
              error={submitted && groupId === ""}
            >
              {groups.map((g) => (
                <MenuItem key={g.id} value={g.id}>
                  {g.teachers.map((t) => t.name).join("、") || "未知"}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 112 }}>
            <InputLabel required error={submitted && year === ""}>
              修读年份
            </InputLabel>
            <Select
              required
              error={submitted && year === ""}
              value={year}
              label="修读年份"
              onChange={(e) => setYear(e.target.value)}
            >
              {rawYearItems.map((y) => (
                <MenuItem key={y} value={String(y)}>
                  {y}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 112 }}>
            <InputLabel required error={submitted && semester === ""}>
              修读学期
            </InputLabel>
            <Select
              required
              error={submitted && semester === ""}
              value={semester}
              label="修读学期"
              onChange={(e) => setSemester(e.target.value)}
            >
              {termItems.map((term) => (
                <MenuItem key={term.value} value={term.value}>
                  {term.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Anonymous toggle */}
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
              />
            }
            label="匿名发布"
            slotProps={{ typography: { variant: "body2" } }}
          />
        </Box>

        {/* Content: Edit / Preview tabs */}
        <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 1.5 }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)}>
            <Tab label="编辑" />
            <Tab label="预览" />
          </Tabs>
        </Box>

        {tab === 0 && (
          <TextField
            fullWidth
            multiline
            minRows={6}
            maxRows={20}
            placeholder="支持 Markdown 语法，分享你的真实上课体验、考核方式与建议..."
            value={content}
            error={submitted && !content.trim()}
            onChange={(e) => setContent(e.target.value)}
          />
        )}

        {tab === 1 && (
          <Box
            sx={{
              border: 1,
              borderColor: "divider",
              borderRadius: 1,
              p: 2,
              minHeight: 168,
            }}
          >
            {content ? (
              <MarkdownRenderer content={content} />
            ) : (
              <Typography variant="body2" color="text.secondary">
                预览区域（无内容）
              </Typography>
            )}
          </Box>
        )}

        {/* Score sliders */}
        <Grid
          container
          columns={{ xs: 1, sm: 2, md: 4 }}
          spacing={2}
          sx={{ mt: 2 }}
        >
          {judgeItems.map((label, i) => (
            <Grid key={label} size={1}>
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Typography variant="body2">{label}</Typography>
                <Typography variant="body2">
                  {gradingEmojis[scores[i] - 1]}{" "}
                  {gradingInfo[
                    ["quality", "workload", "difficulty", "distribution"][
                      i
                    ] as keyof typeof gradingInfo
                  ]?.[scores[i] - 1] ?? ""}
                </Typography>
              </Box>
              <Slider
                value={scores[i]}
                min={1}
                max={5}
                step={1}
                size="small"
                onChange={(_, val) => handleScoreChange(i, val as number)}
                marks
                sx={{
                  color: gradingInfo.color[scores[i] - 1] ?? "#757575",
                }}
              />
            </Grid>
          ))}
        </Grid>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>取消</Button>

        <Box sx={{ flex: 1 }} />

        {existingComment && (
          <Button
            color="error"
            variant={confirmDelete ? "contained" : "text"}
            disableElevation
            onClick={handleDelete}
            disabled={deleteLoading}
            startIcon={
              deleteLoading ? <CircularProgress size={16} /> : <DeleteIcon />
            }
          >
            {confirmDelete ? "确认删除" : "删除"}
          </Button>
        )}
        <Button
          variant="contained"
          disableElevation
          onClick={handleSubmit}
          disabled={loading}
          startIcon={loading ? <CircularProgress size={16} /> : undefined}
        >
          {existingComment ? "更新" : "发布"}
        </Button>
      </DialogActions>
    </>
  );
}
