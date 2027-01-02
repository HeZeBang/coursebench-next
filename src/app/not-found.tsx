"use client";

import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import Link from "next/link";
import SentimentDissatisfiedIcon from "@mui/icons-material/SentimentDissatisfied";

export default function NotFound() {
  return (
    <Container
      maxWidth="sm"
      sx={{
        py: 12,
        textAlign: "center",
        minHeight: "60vh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <SentimentDissatisfiedIcon
        sx={{ fontSize: 80, color: "text.secondary", opacity: 0.6, mb: 2 }}
      />
      <Typography sx={{ fontWeight: 500 }} variant="h3" gutterBottom>
        404
      </Typography>
      <Typography variant="h6" color="text.secondary" gutterBottom>
        页面不存在
      </Typography>
      <Box sx={{ mt: 3 }}>
        <Button
          variant="contained"
          disableElevation
          component={Link}
          href="/"
        >
          返回首页
        </Button>
      </Box>
    </Container>
  );
}
