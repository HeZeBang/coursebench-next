"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CheckIcon from "@mui/icons-material/Check";
import { useTheme } from "@mui/material/styles";

import {
  instituteNames,
  getInstituteDisplayColor,
  getContrastTextColor,
} from "@/constants";
import type { Course } from "@/types";

interface InstituteFilterProps {
  courses: Course[];
  selected: string[];
  onSelectedChange: (selected: string[]) => void;
}

export default function InstituteFilter({
  courses,
  selected,
  onSelectedChange,
}: InstituteFilterProps) {
  const theme = useTheme();

  // Count courses per institute
  const instituteCounts: Record<string, number> = {};
  courses.forEach((c) => {
    const inst = instituteNames.includes(c.institute)
      ? c.institute
      : "其他学院";
    instituteCounts[inst] = (instituteCounts[inst] ?? 0) + 1;
  });

  const handleToggle = (institute: string) => {
    if (selected.includes(institute)) {
      onSelectedChange(selected.filter((s) => s !== institute));
    } else {
      onSelectedChange([...selected, institute]);
    }
  };

  const allSelected = selected.length === instituteNames.length;
  const noneSelected = selected.length === 0;

  return (
    <>
      <Box sx={{ display: "flex", gap: 0.5, mb: 1.25 }}>
        <Button
          size="small"
          disabled={allSelected}
          onClick={() => onSelectedChange(instituteNames)}
        >
          全选
        </Button>
        <Button
          size="small"
          disabled={noneSelected}
          onClick={() => onSelectedChange([])}
        >
          全不选
        </Button>
        <Button
          size="small"
          onClick={() =>
            onSelectedChange(
              instituteNames.filter((s) => !selected.includes(s)),
            )
          }
        >
          反选
        </Button>
      </Box>

      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
        {instituteNames.map((inst) => {
          const isSelected = selected.includes(inst);
          const count = instituteCounts[inst] ?? 0;
          const color = getInstituteDisplayColor(inst, theme.palette.mode);

          return (
            <Chip
              key={inst}
              size="small"
              icon={
                isSelected ? (
                  <CheckIcon
                    sx={{
                      fontSize: "14px !important",
                      color: `${getContrastTextColor(color)} !important`,
                      bgcolor: color,
                      borderRadius: "50%",
                      p: "2px",
                      width: 18,
                      height: 18,
                    }}
                  />
                ) : (
                  <Box
                    component="span"
                    sx={{
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      bgcolor: color,
                      ml: "6px !important",
                      mr: "-2px",
                      flexShrink: 0,
                    }}
                  />
                )
              }
              label={`${inst} (${count})`}
              variant={isSelected ? "filled" : "outlined"}
              onClick={() => handleToggle(inst)}
              sx={{
                maxWidth: "100%",
                height: 28,
                fontSize: "0.78rem",
              }}
            />
          );
        })}
      </Box>
    </>
  );
}
