import { connection } from "next/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getUserId } from "@/server/auth/session";
import { getAllCourses } from "@/server/db/queries";
import { getDailyFeedSeed, getFeedOverview, getFeedStream } from "@/server/db/feed";
import { isFeedExperimentalEnabled } from "@/lib/experimental";
import type { Course, FeedTab } from "@/types";
import FeedPageClient from "./FeedPageClient";

export const metadata: Metadata = {
  title: "发现（实验性） - CourseBench",
  description: "基于时间退火评分与近期开课数据，发现高质量评价、热议讨论与口碑变化。",
};

const VALID_TABS = new Set<FeedTab>(["recommended", "latest", "discussed", "longform"]);

interface FeedPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function FeedPage({ searchParams }: FeedPageProps) {
  if (!isFeedExperimentalEnabled()) {
    notFound();
  }

  await connection();
  const [viewerId, resolvedParams] = await Promise.all([
    getUserId().then((id) => id ?? 0),
    searchParams,
  ]);

  const rawTab = typeof resolvedParams.tab === "string" ? resolvedParams.tab : "";
  const initialTab: FeedTab = VALID_TABS.has(rawTab as FeedTab)
    ? (rawTab as FeedTab)
    : "recommended";
  const initialRecentOnly =
    resolvedParams.recentOnly === "1" || resolvedParams.recentOnly === "true";

  const daySeed = getDailyFeedSeed();

  const [initialOverview, initialStream, initialCourses] = await Promise.all([
    getFeedOverview(viewerId, daySeed),
    getFeedStream(viewerId, {
      tab: initialTab,
      page: 1,
      pageSize: 15,
      seed: daySeed,
      recentOnly: initialRecentOnly,
    }),
    getAllCourses(),
  ]);

  return (
    <FeedPageClient
      initialOverview={initialOverview}
      initialStream={initialStream}
      initialCourses={initialCourses as Course[]}
      initialRecentOnly={initialRecentOnly}
    />
  );
}
