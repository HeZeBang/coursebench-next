"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CheckIcon from "@mui/icons-material/Check";

import type { CourseGroup } from "@/types";

interface TeacherGroupFilterProps {
  groups: CourseGroup[];
  selectedGroupIds: number[];
  onSelectedChange: (ids: number[]) => void;
}

export default function TeacherGroupFilter({
  groups,
  selectedGroupIds,
  onSelectedChange,
}: TeacherGroupFilterProps) {
  const handleToggle = (groupId: number) => {
    if (selectedGroupIds.includes(groupId)) {
      onSelectedChange(selectedGroupIds.filter((id) => id !== groupId));
    } else {
      onSelectedChange([...selectedGroupIds, groupId]);
    }
  };

  if (groups.length === 0) return null;

  const isFiltered = selectedGroupIds.length < groups.length;

  return (
    <Box>
      {isFiltered && (
        <Box sx={{ mb: 1 }}>
          <Button
            size="small"
            onClick={() => onSelectedChange(groups.map((g) => g.id))}
          >
            显示全部授课教师
          </Button>
        </Box>
      )}
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
        {groups.map((group) => {
          const teacherName =
            group.teachers.map((t) => t.name).join("、") || "未知";
          const isSelected = selectedGroupIds.includes(group.id);
          return (
            <Chip
              key={group.id}
              size="small"
              icon={isSelected ? <CheckIcon fontSize="small" /> : undefined}
              color={isSelected ? "primary" : "default"}
              variant={isSelected ? "filled" : "outlined"}
              onClick={() => handleToggle(group.id)}
              label={`${teacherName} (${group.comment_num})`}
              sx={{
                maxWidth: "100%",
                height: "auto",
                minHeight: 28,
                "& .MuiChip-label": {
                  whiteSpace: "normal",
                  py: 0.25,
                },
              }}
            />
          );
        })}
      </Box>
    </Box>
  );
}
