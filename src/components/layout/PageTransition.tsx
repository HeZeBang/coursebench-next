import { ViewTransition, type ReactNode } from "react";

const PAGE_ENTER_MAP = {
  "nav-forward": "md-page-forward",
  "nav-back": "md-page-back",
  "tab-switch": "md-fade-through",
  default: "none",
} as const;

const PAGE_EXIT_MAP = {
  "nav-forward": "md-page-forward",
  "nav-back": "md-page-back",
  "tab-switch": "md-fade-through",
  default: "none",
} as const;

interface PageTransitionProps {
  children: ReactNode;
}

/**
 * Material Design 2 page-level ViewTransition wrapper.
 * Coordinates directional forward/back transitions and tab fade-through
 * while allowing nested shared-element morphs (cards, titles, scores) to animate independently.
 */
export default function PageTransition({ children }: PageTransitionProps) {
  return (
    <ViewTransition
      enter={PAGE_ENTER_MAP}
      exit={PAGE_EXIT_MAP}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
