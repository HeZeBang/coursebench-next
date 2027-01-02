"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Autocomplete, { createFilterOptions } from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import SearchIcon from "@mui/icons-material/Search";

import type { Course } from "@/types";
import {
  ENOUGH_DATA_THRESHOLD,
  getInstituteColor,
  getScoreInfo,
} from "@/constants";
import { averageScore } from "@/utils";
import { useSearchDispatch } from "@/contexts/SearchContext";

interface FeedQuickSearchProps {
  courses: Course[];
}

interface SearchCatalogAction {
  kind: "catalog";
  id: -1;
  query: string;
}

type SearchOption = Course | SearchCatalogAction;

function isCatalogAction(opt: SearchOption): opt is SearchCatalogAction {
  return "kind" in opt && opt.kind === "catalog";
}

const baseFilter = createFilterOptions<Course>({
  limit: 8,
  stringify: (c) =>
    `${c.code} ${c.name} ${c.name_en ?? ""} ${c.category ?? ""} ${c.institute}`,
});

export default function FeedQuickSearch({ courses }: FeedQuickSearchProps) {
  const router = useRouter();
  const searchDispatch = useSearchDispatch();
  const [inputValue, setInputValue] = useState("");

  // Pre-sort by comment count so higher-activity courses appear first on tie
  const sortedCourses = useMemo(
    () => [...courses].sort((a, b) => b.comment_num - a.comment_num),
    [courses],
  );

  return (
    <Autocomplete<SearchOption, false, false, true>
      freeSolo
      size="small"
      options={sortedCourses}
      inputValue={inputValue}
      onInputChange={(_, value) => setInputValue(value)}
      getOptionLabel={(option) => {
        if (typeof option === "string") return option;
        if (isCatalogAction(option)) return option.query;
        return `${option.code} ${option.name}`;
      }}
      filterOptions={(options, params) => {
        const trimmed = params.inputValue.trim();
        if (!trimmed) return [];
        const courseOpts = options.filter(
          (o): o is Course => !isCatalogAction(o),
        );
        const filtered = baseFilter(courseOpts, params);
        const qLower = trimmed.toLowerCase();
        filtered.sort((a, b) => {
          const aPrefix = a.code.toLowerCase().startsWith(qLower) ? 1 : 0;
          const bPrefix = b.code.toLowerCase().startsWith(qLower) ? 1 : 0;
          if (aPrefix !== bPrefix) return bPrefix - aPrefix;
          return b.comment_num - a.comment_num;
        });
        return [
          ...filtered,
          { kind: "catalog", id: -1, query: trimmed },
        ];
      }}
      onChange={(_, value) => {
        if (!value) return;
        if (typeof value === "string") {
          const trimmed = value.trim();
          if (!trimmed) return;
          searchDispatch({ type: "SET_KEYS", payload: trimmed });
          router.push("/");
          return;
        }
        if (isCatalogAction(value)) {
          searchDispatch({ type: "SET_KEYS", payload: value.query });
          router.push("/");
          return;
        }
        router.push(`/course/${value.id}`);
      }}
      noOptionsText="输入课程名、课号或学院"
      renderOption={(props, option) => {
        const { key, ...rest } = props;
        if (isCatalogAction(option)) {
          return (
            <Box
              component="li"
              key="catalog-action"
              {...rest}
              sx={{
                borderTop: 1,
                borderColor: "divider",
                color: "primary.main",
                fontWeight: 500,
                py: 1,
              }}
            >
              <SearchIcon sx={{ fontSize: 18, mr: 1 }} />
              <Typography variant="body2" color="primary" sx={{ fontWeight: 500 }}>
                在全部课程中筛选 “{option.query}”
              </Typography>
            </Box>
          );
        }

        const avg = averageScore(option.score);
        const { color: scoreColor } = getScoreInfo(avg, option.comment_num);
        const instColor = getInstituteColor(option.institute);

        return (
          <Box
            component="li"
            key={key}
            {...rest}
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1.5,
              width: "100%",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
              <Chip
                label={option.code}
                size="small"
                sx={{
                  bgcolor: instColor,
                  color: "#fff",
                  fontSize: "0.7rem",
                  height: 20,
                  borderRadius: 0.75,
                  flexShrink: 0,
                }}
              />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                  {option.name}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                  {option.institute} · {option.credit} 学分 · {option.comment_num} 评
                </Typography>
              </Box>
            </Box>
            <Typography
              variant="body2"
              sx={{
                fontWeight: 700,
                color: scoreColor,
                flexShrink: 0,
              }}
            >
              {option.comment_num >= ENOUGH_DATA_THRESHOLD
                ? avg.toFixed(1)
                : "-"}
            </Typography>
          </Box>
        );
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder="直达查课：课程名 / 课号 / 学院"
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps.input,
              startAdornment: (
                <>
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" color="action" />
                  </InputAdornment>
                  {params.slotProps.input.startAdornment}
                </>
              ),
            },
          }}
        />
      )}
      sx={{
        width: "100%",
        bgcolor: "background.paper",
        borderRadius: 1,
      }}
    />
  );
}
