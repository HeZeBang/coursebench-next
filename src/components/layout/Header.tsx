"use client";

import React, { useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import Container from "@mui/material/Container";
import Collapse from "@mui/material/Collapse";
import Divider from "@mui/material/Divider";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import MuiLink from "@mui/material/Link";
import useMediaQuery from "@mui/material/useMediaQuery";
import useScrollTrigger from "@mui/material/useScrollTrigger";
import { useTheme } from "@mui/material/styles";
import MenuIcon from "@mui/icons-material/Menu";
import SearchIcon from "@mui/icons-material/Search";
import ClearIcon from "@mui/icons-material/Clear";
import RegexIcon from "@mui/icons-material/DataObject";
import PersonIcon from "@mui/icons-material/Person";
import LogoutIcon from "@mui/icons-material/Logout";
import FeedbackOutlinedIcon from "@mui/icons-material/FeedbackOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import RateReviewOutlinedIcon from "@mui/icons-material/RateReviewOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import LoginOutlinedIcon from "@mui/icons-material/LoginOutlined";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";

import { useAuth, useAuthDispatch } from "@/contexts/AuthContext";
import { useSearch, useSearchDispatch } from "@/contexts/SearchContext";
import { useSnackbar } from "@/contexts/SnackbarContext";
import api from "@/lib/api";
import { clearPreset } from "@/lib/cookies";
import LoginDialog from "@/components/user/LoginDialog";
import RegisterDialog from "@/components/user/RegisterDialog";
import UserAvatar from "@/components/user/UserAvatar";
import ThemeToggle from "@/components/ThemeToggle";
import MobileDrawer from "./MobileDrawer";
import Logo from "../Logo";

const navLinks = [
  { label: "全部课程", href: "/", icon: MenuBookOutlinedIcon },
  { label: "最近评价", href: "/recent", icon: RateReviewOutlinedIcon },
  { label: "关于我们", href: "/about", icon: InfoOutlinedIcon },
] as const;

export default function Header() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const pathname = usePathname();
  const elevated = useScrollTrigger({
    disableHysteresis: true,
    threshold: 4,
  });

  const { isLogin, userProfile } = useAuth();
  const authDispatch = useAuthDispatch();
  const { keys, isRegexp } = useSearch();
  const searchDispatch = useSearchDispatch();
  const showSnackbar = useSnackbar();

  // Menu & dialog state
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);

  const isInvalidRegex = useMemo(() => {
    if (!isRegexp || !keys.trim()) return false;
    try {
      new RegExp(keys, "i");
      return false;
    } catch {
      return true;
    }
  }, [isRegexp, keys]);

  const handleUserMenuOpen = useCallback(
    (e: React.MouseEvent<HTMLElement>) => setAnchorEl(e.currentTarget),
    [],
  );
  const handleUserMenuClose = useCallback(() => setAnchorEl(null), []);

  const handleLogout = useCallback(async () => {
    try {
      await api.post("/v1/user/logout");
    } catch {
      // Ignore
    }
    authDispatch({ type: "LOGOUT" });
    clearPreset();
    handleUserMenuClose();
    showSnackbar("已退出登录", "success");
  }, [authDispatch, handleUserMenuClose, showSnackbar]);

  return (
    <>
      <AppBar
        position="sticky"
        color="inherit"
        elevation={elevated ? 4 : 0}
        style={{ viewTransitionName: "site-header" }}
        sx={{
          bgcolor: "background.paper",
          color: "text.primary",
          borderBottom: 1,
          borderColor: elevated ? "transparent" : "divider",
          transition: theme.transitions.create(
            ["box-shadow", "border-color"],
            { duration: theme.transitions.duration.short },
          ),
        }}
      >
        <Container maxWidth="lg" disableGutters>
          <Toolbar sx={{ px: { xs: 1.5, sm: 3 }, minHeight: { xs: 56, md: 64 } }}>
            {/* Mobile menu button */}
            {isMobile && (
              <IconButton
                edge="start"
                color="inherit"
                aria-label="打开导航菜单"
                onClick={() => setDrawerOpen(true)}
                sx={{ mr: 1 }}
              >
                <MenuIcon />
              </IconButton>
            )}

            {/* Logo */}
            <Box
              component={Link}
              href="/"
              transitionTypes={[pathname.startsWith("/course/") ? "nav-back" : "tab-switch"]}
              sx={{
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                mr: 3,
              }}
            >
              <Logo size={40} sx={{ width: 124 }} />
            </Box>

            {/* Desktop nav links — flush bottom MD2 Tabs */}
            {!isMobile && (
              <Tabs
                value={
                  navLinks.some((link) => link.href === pathname)
                    ? pathname
                    : false
                }
                variant="scrollable"
                scrollButtons="auto"
                aria-label="主导航"
                sx={{
                  minHeight: 64,
                  "& .MuiTab-root": {
                    minHeight: 64,
                    px: 2,
                  },
                }}
              >
                {navLinks.map((link) => (
                  <Tab
                    key={link.href}
                    label={link.label}
                    value={link.href}
                    component={Link}
                    href={link.href}
                    transitionTypes={[
                      link.href === "/" && pathname.startsWith("/course/")
                        ? "nav-back"
                        : "tab-switch",
                    ]}
                  />
                ))}
              </Tabs>
            )}

            <Box sx={{ flexGrow: 1 }} />

            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mr: 1 }}>
              <ThemeToggle />
            </Box>

            {/* Auth buttons / User menu */}
            {isLogin && userProfile ? (
              <>
                <Tooltip title={userProfile.nickname || "个人账户"}>
                  <IconButton
                    onClick={handleUserMenuOpen}
                    size="small"
                    aria-label="账户菜单"
                    aria-haspopup="true"
                    aria-expanded={Boolean(anchorEl)}
                  >
                    <UserAvatar userProfile={userProfile} size={32} />
                  </IconButton>
                </Tooltip>
                <Menu
                  anchorEl={anchorEl}
                  open={Boolean(anchorEl)}
                  onClose={handleUserMenuClose}
                  transformOrigin={{ horizontal: "right", vertical: "top" }}
                  anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
                  slotProps={{
                    paper: {
                      sx: {
                        mt: 1,
                        minWidth: 240,
                        maxWidth: 300,
                      },
                    },
                  }}
                >
                  <Box
                    sx={{
                      px: 2,
                      py: 1.5,
                      display: "flex",
                      alignItems: "center",
                      gap: 1.5,
                    }}
                  >
                    <UserAvatar userProfile={userProfile} size={40} />
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="subtitle2" noWrap>
                        {userProfile.nickname}
                        {userProfile.realname && ` (${userProfile.realname})`}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        noWrap
                        sx={{ display: "block" }}
                      >
                        {userProfile.email}
                      </Typography>
                    </Box>
                  </Box>

                  <Divider sx={{ my: 0.5 }} />

                  <MenuItem
                    component={Link}
                    href={`/user/${userProfile.id}`}
                    onClick={handleUserMenuClose}
                  >
                    <ListItemIcon>
                      <PersonIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText>个人主页</ListItemText>
                  </MenuItem>
                  <MenuItem
                    component="a"
                    href="https://github.com/ShanghaitechGeekPie/coursebench_official/issues"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleUserMenuClose}
                  >
                    <ListItemIcon>
                      <FeedbackOutlinedIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText>反馈 (GitHub)</ListItemText>
                  </MenuItem>
                  <MenuItem onClick={handleLogout}>
                    <ListItemIcon>
                      <LogoutIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText>退出登录</ListItemText>
                  </MenuItem>

                  <Divider sx={{ my: 0.5 }} />

                  <Box
                    sx={{
                      px: 2,
                      py: 1,
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      gap: 1,
                    }}
                  >
                    <MuiLink
                      component={Link}
                      href="/terms-of-service"
                      variant="caption"
                      color="text.secondary"
                      underline="hover"
                      onClick={handleUserMenuClose}
                    >
                      用户协议
                    </MuiLink>
                    <Typography variant="caption" color="text.secondary">
                      ·
                    </Typography>
                    <MuiLink
                      component={Link}
                      href="/privacy-policy"
                      variant="caption"
                      color="text.secondary"
                      underline="hover"
                      onClick={handleUserMenuClose}
                    >
                      隐私政策
                    </MuiLink>
                  </Box>
                </Menu>
              </>
            ) : (
              <Box sx={{ display: { xs: "none", sm: "flex" }, gap: 1 }}>
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => setRegisterOpen(true)}
                >
                  注册
                </Button>
                <Button
                  variant="contained"
                  disableElevation
                  size="small"
                  onClick={() => setLoginOpen(true)}
                >
                  登录
                </Button>
              </Box>
            )}
          </Toolbar>
        </Container>

        <Collapse in={pathname === "/"}>
          <Container maxWidth="lg" sx={{ pb: 1.5, pt: 0.25 }}>
            <Box sx={{ display: "flex", justifyContent: "center" }}>
              <TextField
                size="small"
                fullWidth
                sx={{ maxWidth: 680 }}
                error={isInvalidRegex}
                helperText={isInvalidRegex ? "正则表达式语法有误" : undefined}
                placeholder={
                  isRegexp
                    ? "输入正则表达式搜索课程名称、编号或类别"
                    : "搜索课程名称、编号或类别，空格分隔关键词"
                }
                value={keys}
                onChange={(e) =>
                  searchDispatch({ type: "SET_KEYS", payload: e.target.value })
                }
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon fontSize="small" color="action" />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        {keys && (
                          <Tooltip title="清空搜索">
                            <IconButton
                              size="small"
                              aria-label="清空搜索"
                              onClick={() =>
                                searchDispatch({ type: "SET_KEYS", payload: "" })
                              }
                            >
                              <ClearIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Tooltip
                          title={isRegexp ? "关闭正则搜索" : "开启正则搜索"}
                        >
                          <IconButton
                            size="small"
                            aria-label="切换正则表达式搜索"
                            aria-pressed={isRegexp}
                            onClick={() =>
                              searchDispatch({ type: "TOGGLE_REGEXP" })
                            }
                            color={isRegexp ? "primary" : "default"}
                            sx={{
                              bgcolor: isRegexp ? "action.selected" : undefined,
                            }}
                          >
                            <RegexIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Box>
          </Container>
        </Collapse>
      </AppBar>

      {/* Dialogs */}
      <LoginDialog
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSwitchToRegister={() => {
          setLoginOpen(false);
          setRegisterOpen(true);
        }}
      />
      <RegisterDialog
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onSwitchToLogin={() => {
          setRegisterOpen(false);
          setLoginOpen(true);
        }}
      />

      {/* Mobile drawer */}
      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <List sx={{ px: 1 }}>
          {navLinks.map((link) => {
            const Icon = link.icon;
            const selected = pathname === link.href;
            return (
              <ListItem key={link.href} disablePadding sx={{ mb: 0.5 }}>
                <ListItemButton
                  component={Link}
                  href={link.href}
                  transitionTypes={[
                    link.href === "/" && pathname.startsWith("/course/")
                      ? "nav-back"
                      : "tab-switch",
                  ]}
                  selected={selected}
                  onClick={() => setDrawerOpen(false)}
                  sx={{ borderRadius: 1 }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: 40,
                      color: selected ? "primary.main" : undefined,
                    }}
                  >
                    <Icon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText
                    primary={link.label}
                    slotProps={{
                      primary: {
                        color: selected ? "primary" : "inherit",
                        sx: { fontWeight: selected ? 600 : 400 },
                      },
                    }}
                  />
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>
        {(!isLogin || !userProfile) && (
          <>
            <Divider />
            <List sx={{ px: 1 }}>
              <ListItem disablePadding sx={{ mb: 0.5 }}>
                <ListItemButton
                  onClick={() => {
                    setDrawerOpen(false);
                    setLoginOpen(true);
                  }}
                  sx={{ borderRadius: 1 }}
                >
                  <ListItemIcon sx={{ minWidth: 40 }}>
                    <LoginOutlinedIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary="登录" />
                </ListItemButton>
              </ListItem>
              <ListItem disablePadding>
                <ListItemButton
                  onClick={() => {
                    setDrawerOpen(false);
                    setRegisterOpen(true);
                  }}
                  sx={{ borderRadius: 1 }}
                >
                  <ListItemIcon sx={{ minWidth: 40 }}>
                    <PersonAddOutlinedIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary="注册" />
                </ListItemButton>
              </ListItem>
            </List>
          </>
        )}
      </MobileDrawer>
    </>
  );
}
