"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";

import type { Course } from "@/types";
import { ENOUGH_DATA_THRESHOLD, getInstituteColor, getScoreInfo } from "@/constants";
import { averageScore } from "@/utils";
import { useSearchDispatch } from "@/contexts/SearchContext";

interface FeedQuickSearchProps {
  courses: Course[];
}

export default function FeedQuickSearch({ courses }: FeedQuickSearchProps) {
  const router = useRouter();
  const searchDispatch = useSearchDispatch();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);

  const matches = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const tokens = trimmed
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    return courses
      .filter((c) => {
        const hay = `${c.code} ${c.name} ${c.name_en ?? ""} ${c.category ?? ""} ${c.institute}`.toLowerCase();
        return tokens.every((t) => hay.includes(t));
      })
      .sort((a, b) => {
        // Exact code prefix match first, then more comments
        const qLower = trimmed.toLowerCase();
        const aExact = a.code.toLowerCase().startsWith(qLower) ? 1 : 0;
        const bExact = b.code.toLowerCase().startsWith(qLower) ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        return b.comment_num - a.comment_num;
      })
      .slice(0, 7);
  }, [courses, query]);

  const handleGoToCatalog = () => {
    searchDispatch({ type: "SET_KEYS", payload: query.trim() });
    router.push("/");
  };

  const showDropdown = focused && query.trim().length > 0;

  return (
    <Box sx={{ position: "relative" }}>
      <TextField
        fullWidth
        size="small"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 180)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && query.trim()) {
            e.preventDefault();
            if (matches.length === 1) {
              router.push(`/course/${matches[0].id}`);
            } else {
              handleGoToCatalog();
            }
          }
        }}
        placeholder="直达查课：输入课程名、课号或学院（回车前往课程库）"
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
            endAdornment: query ? (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  aria-label="清空搜索"
                  onClick={() => setQuery("")}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ) : undefined,
          },
        }}
        sx={{
          bgcolor: "background.paper",
          borderRadius: 1,
        }}
      />

      {showDropdown && (
        <Paper
          elevation={6}
          sx={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            mt: 0.5,
            zIndex: 30,
            maxHeight: 380,
            overflowY: "auto",
            border: 1,
            borderColor: "divider",
          }}
        >
          {matches.length === 0 ? (
            <Box sx={{ p: 2, textAlign: "center" }}>
              <Typography variant="body2" color="text.secondary">
                没有匹配“{query.trim()}”的课程
              </Typography>
            </Box>
          ) : (
            <List dense disablePadding>
              {matches.map((c) => {
                const avg = averageScore(c.score);
                const { color: scoreColor } = getScoreInfo(avg, c.comment_num);
                const instColor = getInstituteColor(c.institute);
                return (
                  <ListItemButton
                    key={c.id}
                    component={Link}
                    href={`/course/${c.id}`}
                    sx={{ py: 1 }}
                  >
                    <Chip
                      label={c.code}
                      size="small"
                      sx={{
                        mr: 1.25,
                        bgcolor: instColor,
                        color: "#fff",
                        fontSize: "0.7rem",
                        height: 20,
                        flexShrink: 0,
                      }}
                    />
                    <ListItemText
                      primary={
                        <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                          {c.name}
                        </Typography>
                      }
                      secondary={
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {c.institute} · {c.credit} 学分 · {c.comment_num} 条评价
                        </Typography>
                      }
                    />
                    <Typography
                      variant="subtitle2"
                      sx={{
                        ml: 1,
                        fontWeight: 700,
                        color: scoreColor,
                        flexShrink: 0,
                      }}
                    >
                      {c.comment_num >= ENOUGH_DATA_THRESHOLD
                        ? `${avg.toFixed(1)}`
                        : "待评"}
                    </Typography>
                  </ListItemButton>
                );
              })}
            </List>
          )}
          <Box
            sx={{
              px: 1.5,
              py: 1,
              borderTop: 1,
              borderColor: "divider",
              display: "flex",
              justifyContent: "flex-end",
            }}
          >
            <Button
              size="small"
              endIcon={<ArrowForwardIcon />}
              onMouseDown={(e) => {
                e.preventDefault();
                handleGoToCatalog();
              }}
            >
              在全部课程中筛选“{query.trim()}”
            </Button>
          </Box>
        </Paper>
      )}
    </Box>
  );
}
