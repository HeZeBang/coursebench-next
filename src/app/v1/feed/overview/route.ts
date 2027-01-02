import { NextResponse } from "next/server";
import { connection } from "next/server";
import { handleRoute, okResponse } from "@/server/response";
import { getUserId } from "@/server/auth/session";
import { getFeedOverview } from "@/server/db/feed";
import { isFeedExperimentalEnabled } from "@/lib/experimental";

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
    const rawSeed = Number(searchParams.get("seed"));
    const seed = Number.isFinite(rawSeed) && rawSeed > 0 ? Math.floor(rawSeed) : 1;
    const data = await getFeedOverview(viewerId, seed);
    return okResponse(data);
  });
}
