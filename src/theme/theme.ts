"use client";

import { createTheme, type PaletteMode } from "@mui/material/styles";

// Create Material Design 2 theme based on mode (light or dark)
export const getTheme = (mode: PaletteMode) => {
  const isLight = mode === "light";

  return createTheme({
    cssVariables: true,
    palette: {
      mode,
      ...(isLight
        ? {
            primary: {
              main: "#1976d2",
              light: "#42a5f5",
              dark: "#1565c0",
            },
            secondary: {
              main: "#9c27b0",
              light: "#ba68c8",
              dark: "#7b1fa2",
            },
            error: {
              main: "#d32f2f",
            },
            warning: {
              main: "#ed6c02",
            },
            success: {
              main: "#2e7d32",
            },
            background: {
              default: "#fafafa",
              paper: "#ffffff",
            },
          }
        : {
            // MD2 Dark Theme: desaturated 200-level tones for WCAG AA contrast on #121212
            primary: {
              main: "#90caf9",
              light: "#e3f2fd",
              dark: "#42a5f5",
            },
            secondary: {
              main: "#ce93d8",
              light: "#f3e5f5",
              dark: "#ab47bc",
            },
            error: {
              main: "#ef5350",
            },
            warning: {
              main: "#ffa726",
            },
            success: {
              main: "#66bb6a",
            },
            background: {
              default: "#121212",
              // Keeping paper at #121212 enables MUI's built-in MD2 dark-theme elevation overlays
              paper: "#121212",
            },
          }),
    },
    typography: {
      fontFamily: [
        "var(--font-roboto)",
        "Roboto",
        '"Noto Sans SC"',
        "-apple-system",
        "BlinkMacSystemFont",
        '"Segoe UI"',
        '"Helvetica Neue"',
        "Arial",
        "sans-serif",
        '"Apple Color Emoji"',
        '"Segoe UI Emoji"',
      ].join(","),
      h4: {
        fontWeight: 500,
        letterSpacing: "0.00735em",
      },
      h5: {
        fontWeight: 500,
        letterSpacing: "0em",
      },
      h6: {
        fontWeight: 500,
        letterSpacing: "0.0075em",
      },
      subtitle1: {
        fontWeight: 500,
      },
      subtitle2: {
        fontWeight: 500,
      },
      button: {
        fontWeight: 500,
        textTransform: "none",
      },
    },
    shape: {
      borderRadius: 4,
    },
    components: {
      MuiCard: {
        defaultProps: {
          elevation: 1,
        },
        styleOverrides: {
          root: {
            borderRadius: 8,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 8,
          },
        },
      },
      MuiMenu: {
        defaultProps: {
          elevation: 8,
        },
        styleOverrides: {
          paper: {
            borderRadius: 4,
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: "none",
            fontWeight: 500,
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: "none",
            fontWeight: 500,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 500,
          },
        },
      },
      MuiTextField: {
        defaultProps: {
          variant: "outlined",
        },
      },
      MuiAppBar: {
        defaultProps: {
          elevation: 0,
        },
      },
      MuiTableCell: {
        styleOverrides: {
          head: {
            fontWeight: 600,
          },
        },
      },
    },
  });
};

// Default light theme export for compatibility
const theme = getTheme("light");
export default theme;
