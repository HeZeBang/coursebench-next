import { NextResponse } from "next/server";
import { connection } from "next/server";
import { handleRoute, okResponse } from "@/server/response";
import { getUserId } from "@/server/auth/session";
import { getFeedStream } from "@/server/db/feed";
import { isFeedExperimentalEnabled } from "@/lib/experimental";
import type { FeedTab } from "@/types";

const VALID_TABS = new Set<FeedTab>(["recommended", "latest", "discussed", "longform"]);

export async function GET(req: Request) {
  if (!isFeedExperimentalEnabled()) {
    return NextResponse.json(
      { error: true, msg: "Feed experimental feature is disabled" },
      { status: 404 },
    );
  }

  return handleRoute(async () => {
    await connection();
    const viewerId = (await getUserId()) ?? 0;
    const { searchParams } = new URL(req.url);

    const rawTab = searchParams.get("tab") as FeedTab | null;
    const tab: FeedTab = rawTab && VALID_TABS.has(rawTab) ? rawTab : "recommended";

    const rawPage = Number(searchParams.get("page"));
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

    const rawSeed = Number(searchParams.get("seed"));
    const seed = Number.isFinite(rawSeed) && rawSeed > 0 ? Math.floor(rawSeed) : 1;

    const recentOnly =
      searchParams.get("recentOnly") === "1" ||
      searchParams.get("recentOnly") === "true";

    const data = await getFeedStream(viewerId, {
      tab,
      page,
      pageSize: 15,
      seed,
      recentOnly,
    });
    return okResponse(data);
  });
}
