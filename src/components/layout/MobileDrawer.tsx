"use client";

import Drawer from "@mui/material/Drawer";
import Divider from "@mui/material/Divider";
import Box from "@mui/material/Box";
import Logo from "../Logo";

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
  children?: React.ReactNode;
}

export default function MobileDrawer({
  open,
  onClose,
  children,
}: MobileDrawerProps) {
  return (
    <Drawer anchor="left" open={open} onClose={onClose}>
      <Box sx={{ width: 260, display: "flex", flexDirection: "column" }}>
        <Box sx={{ px: 2, py: 1.5, display: "flex", alignItems: "center" }}>
          <Logo size={40} sx={{ width: 120 }} />
        </Box>
        <Divider />
        {children}
      </Box>
    </Drawer>
  );
}
