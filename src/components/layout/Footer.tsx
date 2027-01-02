"use client";

import NextLink from "next/link";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";
import Link from "@mui/material/Link";
import Box from "@mui/material/Box";

export default function Footer() {
  const version = process.env.NEXT_PUBLIC_VERSION ?? "dev";
  const buildDate = process.env.NEXT_PUBLIC_BUILD_DATE ?? "";

  return (
    <Box component="footer" sx={{ mt: "auto", py: 3 }}>
      <Divider />
      <Container maxWidth="lg" sx={{ pt: 2.5 }}>
        <Typography variant="body2" color="text.secondary" align="center">
          © {new Date().getFullYear()}{" "}
          <Link component={NextLink} href="/" color="inherit" underline="hover">
            CourseBench
          </Link>
          {" · "}v{version}
          {buildDate && ` · ${buildDate}`}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          align="center"
          sx={{ display: "block", mt: 0.75 }}
        >
          CourseBench NEXT by Project Course
          {" · "}
          <Link component={NextLink} href="/about" color="inherit" underline="hover">
            关于我们
          </Link>
          {" · "}
          <Link
            component={NextLink}
            href="/terms-of-service"
            color="inherit"
            underline="hover"
          >
            用户协议
          </Link>
          {" · "}
          <Link
            component={NextLink}
            href="/privacy-policy"
            color="inherit"
            underline="hover"
          >
            隐私政策
          </Link>
        </Typography>
      </Container>
    </Box>
  );
}
