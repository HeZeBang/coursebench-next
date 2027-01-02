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
import Chip from "@mui/material/Chip";
import UserAvatar from "../user/UserAvatar";
import { useAuth } from "@/contexts/AuthContext";
import {
  commentSemesterToAcademicCode,
  getDefaultCommentSemester,
} from "@/utils";

const NEW_REVIEW_TEMPLATE = `### 课程质量与教学
- 

### 作业与考核难度
- 

### 给分情况与选课建议
- `;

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
  const [error, setError] = useState("");
  const [tab, setTab] = useState(0); // 0: edit, 1: preview

  const defaultSem = getDefaultCommentSemester();

  // Form fields
  const [title, setTitle] = useState(existingComment?.title ?? "");
  const [content, setContent] = useState(existingComment?.content ?? "");
  const [scores, setScores] = useState<number[]>(
    existingComment?.score ?? [3, 3, 3, 3],
  );
  const [groupId, setGroupId] = useState(
    existingComment?.group?.id ?? (groups.length === 1 ? groups[0].id : undefined),
  );
  const [year, setYear] = useState(
    existingComment?.semester
      ? String(Math.floor(existingComment.semester / 100))
      : defaultSem.year,
  );
  const [semester, setSemester] = useState(
    existingComment?.semester
      ? String(existingComment.semester % 100).padStart(2, "0")
      : defaultSem.term,
  );

  const { userProfile } = useAuth();

  const [isAnonymous, setIsAnonymous] = useState(
    existingComment?.is_anonymous ?? false,
  );

  // Reset form when switching between edit targets
  useEffect(() => {
    const nextDefault = getDefaultCommentSemester();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resync the form when the edit target changes
    setTitle(existingComment?.title ?? "");
    setContent(existingComment?.content ?? "");
    setScores(existingComment?.score ?? [3, 3, 3, 3]);
    setGroupId(
      existingComment?.group?.id ?? (groups.length === 1 ? groups[0].id : undefined),
    );
    setYear(
      existingComment?.semester
        ? String(Math.floor(existingComment.semester / 100))
        : nextDefault.year,
    );
    setSemester(
      existingComment?.semester
        ? String(existingComment.semester % 100).padStart(2, "0")
        : nextDefault.term,
    );
    setIsAnonymous(
      existingComment?.is_anonymous ?? false,
    );
    setError("");
    setTab(0);
  }, [existingComment, groups]);

  const selectedAcademicCode =
    year && semester
      ? commentSemesterToAcademicCode(Number(year) * 100 + Number(semester))
      : null;

  const handleInsertTemplate = useCallback(() => {
    setTab(0);
    setContent((prev) =>
      prev.trim() ? `${prev.trim()}\n\n${NEW_REVIEW_TEMPLATE}` : NEW_REVIEW_TEMPLATE,
    );
  }, []);

  const handleAppendFollowUp = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    const section = `\n\n---\n### 追评更新（${today}）\n- 出分/近况补充：`;
    setTab(0);
    setContent((prev) => (prev.trim() ? `${prev.trim()}${section}` : section.trimStart()));
  }, []);

  const handleScoreChange = useCallback(
    (index: number, value: number) => {
      const newScores = [...scores];
      newScores[index] = value;
      setScores(newScores);
    },
    [scores],
  );

  const handleSubmit = useCallback(async () => {
    if (!content.trim()) {
      setError("请输入评价内容");
      return;
    }
    if (groupId === null || year == "" || semester == "" || title == "") {
      setError("请填写所有必填项");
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
            title,
            content,
            semester: semesterValue,
            is_anonymous: isAnonymous,
            scores: scores,
            student_score_ranking: 2, // Default value, not yet supported
          }
        : {
            group: groupId,
            title,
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
  }, [existingComment, showSnackbar, onSuccess]);

  return (
    <>
      <DialogTitle>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {onBack && (
            <IconButton size="small" onClick={onBack} edge="start">
              <ArrowBackIcon />
            </IconButton>
          )}
          {existingComment ? "编辑评价" : "写评价"}
        </Box>
      </DialogTitle>

      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box sx={{ display: "flex", gap: 2, alignItems: "baseline" }}>
          <UserAvatar
            userProfile={isAnonymous ? null : userProfile}
            size={40}
          />

          {/* Title */}
          <TextField
            fullWidth
            variant="standard"
            size="small"
            label="标题"
            required
            error={title == ""}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            sx={{ mb: 2 }}
          />
        </Box>

        {/* Teacher select + Year + Semester */}
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mb: 2 }}>
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel variant="standard" required error={!groupId}>
              教师
            </InputLabel>
            <Select
              variant="standard"
              value={groupId}
              label="教师"
              onChange={(e) => setGroupId(Number(e.target.value))}
              disabled={!!existingComment}
              required
              error={!groupId}
            >
              {groups.map((g) => (
                <MenuItem key={g.id} value={g.id}>
                  {g.teachers.map((t) => t.name).join(", ") || "未知"}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 100 }}>
            <InputLabel variant="standard" required error={year == ""}>
              修读年份
            </InputLabel>
            <Select
              required
              error={year == ""}
              variant="standard"
              value={year}
              label="修读年份"
              onChange={(e) => setYear(e.target.value)}
            >
              {rawYearItems.map((y) => (
                <MenuItem key={y} value={y}>
                  {y}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 100 }}>
            <InputLabel variant="standard" required error={semester == ""}>
              修读学期
            </InputLabel>
            <Select
              required
              error={semester == ""}
              variant="standard"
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
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
              />
            }
            label="匿名发布"
            sx={{ mt: 1 }}
          />
        </Box>

        {selectedAcademicCode && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mt: -1, mb: 1.5 }}
          >
            对应教务学期：{selectedAcademicCode}（自然年 {year} 年
            {termItems.find((t) => t.value === semester)?.label ?? ""}）
          </Typography>
        )}

        {/* Content: Edit / Preview tabs + quick helper chips */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 1,
            mb: 1,
          }}
        >
          <Tabs value={tab} onChange={(_, v) => setTab(v)}>
            <Tab label="编辑" />
            <Tab label="预览" />
          </Tabs>

          {existingComment ? (
            <Chip
              label="追加出分 / 近况追评"
              size="small"
              color="info"
              variant="outlined"
              clickable
              onClick={handleAppendFollowUp}
            />
          ) : (
            <Chip
              label="插入评价模板"
              size="small"
              variant="outlined"
              clickable
              onClick={handleInsertTemplate}
            />
          )}
        </Box>

        {existingComment && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mb: 1 }}
          >
            出分或课程情况有变化？补充追评并更新下方四维评分，发布 7 天后的实质更新会在「发现」流重新曝光。
          </Typography>
        )}

        {tab === 0 && (
          <TextField
            fullWidth
            multiline
            minRows={6}
            maxRows={20}
            placeholder="支持 Markdown 语法..."
            value={content}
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
              minHeight: 150,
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
                  color: gradingInfo.color[scores[i] - 1] ?? "#B0B0B0",
                }}
              />
            </Grid>
          ))}
        </Grid>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>取消</Button>

        <Box sx={{ flex: 1 }} />

        {existingComment && (
          <Button
            color="error"
            onClick={handleDelete}
            disabled={deleteLoading}
            startIcon={
              deleteLoading ? <CircularProgress size={16} /> : <DeleteIcon />
            }
          >
            删除
          </Button>
        )}
        <Button
          variant="contained"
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
