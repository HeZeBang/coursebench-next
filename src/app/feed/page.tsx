import { connection } from "next/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getUserId } from "@/server/auth/session";
import { getAllCourses } from "@/server/db/queries";
import { getDailyFeedSeed, getFeedOverview, getFeedStream } from "@/server/db/feed";
import { isFeedExperimentalEnabled } from "@/lib/experimental";
import type { Course } from "@/types";
import FeedPageClient from "./FeedPageClient";

export const metadata: Metadata = {
  title: "发现（实验性） - CourseBench",
  description: "基于时间退火评分与近期开课数据，发现高质量评价、热议讨论与口碑变化。",
};

export default async function FeedPage() {
  if (!isFeedExperimentalEnabled()) {
    notFound();
  }

  await connection();
  const viewerId = (await getUserId()) ?? 0;

  const daySeed = getDailyFeedSeed();

  const [initialOverview, initialStream, initialCourses] = await Promise.all([
    getFeedOverview(viewerId, daySeed),
    getFeedStream(viewerId, {
      tab: "recommended",
      page: 1,
      pageSize: 15,
      seed: daySeed,
      recentOnly: false,
    }),
    getAllCourses(),
  ]);

  return (
    <FeedPageClient
      initialOverview={initialOverview}
      initialStream={initialStream}
      initialCourses={initialCourses as Course[]}
    />
  );
}
