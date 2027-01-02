import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";

interface EmptyStateProps {
  message?: string;
  title?: string;
}

/**
 * Material Design 2 empty state placeholder component.
 */
export default function EmptyState({
  message = "这里什么都没有...",
  title,
}: EmptyStateProps) {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        py: 8,
        px: 2,
        color: "text.secondary",
      }}
    >
      <InboxOutlinedIcon
        sx={{
          fontSize: 56,
          mb: 1.5,
          opacity: 0.45,
        }}
      />
      {title && (
        <Typography variant="subtitle1" color="text.primary" gutterBottom>
          {title}
        </Typography>
      )}
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 360 }}>
        {message}
      </Typography>
    </Box>
  );
}
