"use client";

import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Avatar from "@mui/material/Avatar";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";

import type { Teacher } from "@/types";
import {
  getInstituteDisplayColor,
  getContrastTextColor,
} from "@/constants";

interface TeacherProfileProps {
  teacher: Teacher;
}

export default function TeacherProfile({ teacher }: TeacherProfileProps) {
  const theme = useTheme();
  const instColor = getInstituteDisplayColor(
    teacher.institute,
    theme.palette.mode,
  );
  const instTextColor = getContrastTextColor(instColor);

  return (
    <Card>
      <CardContent sx={{ textAlign: "center" }}>
        <Avatar
          sx={{
            width: 80,
            height: 80,
            mx: "auto",
            mb: 2,
            bgcolor: instColor,
            fontSize: "2rem",
            color: instTextColor,
          }}
          src={teacher.photo}
        >
          {teacher.name.charAt(0)}
        </Avatar>
        <Typography sx={{ fontWeight: 500 }} variant="h5">
          {teacher.name}
        </Typography>
        {teacher.job && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {teacher.job}
          </Typography>
        )}
        <Box
          sx={{ mt: 1, display: "flex", justifyContent: "center", gap: 0.5 }}
        >
          <Chip
            label={teacher.institute}
            size="small"
            sx={{ bgcolor: instColor, color: instTextColor }}
          />
        </Box>
        {teacher.introduction && (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mt: 2, textAlign: "left" }}
          >
            {teacher.introduction}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}
