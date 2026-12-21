import { createHash } from "node:crypto";
import {
  ARCHIVE_IDENTITY_VERSION,
  ARCHIVE_SCHEMA_VERSION,
  SCORING_VERSION,
  isScoreYakuId,
} from "@mahjong-scoring/core";
import { YAKU_PRACTICE_SEEN_LIMIT } from "@mahjong-scoring/features/practice/yaku-practice";
import { and, eq, sql, arrayOverlaps, notInArray } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  practiceProblems as problems,
  practiceProblemFacets as facets,
} from "@/lib/db";
import { readJsonBody } from "@/lib/request-body";
import { enforceIpRateLimit } from "@/lib/rate-limit-ip";
import {
  mobileJson,
  mobileInvalidRequest,
  mobileRateLimited,
  mobilePreflight,
} from "@/lib/mobile-api/response";

const input = z.object({
  ids: z.array(z.string().refine(isScoreYakuId)).min(1).max(16),
  excluded: z.array(z.string().max(1024)).max(YAKU_PRACTICE_SEEN_LIMIT),
});

/** 匿名でも使える生成素材。利用者や保存元の列は返さない。
 * 通常の端末生成と同じく、採用するたびに別途 agari-score の出題許可を取る。 */
export async function POST(request: Request) {
  if (await enforceIpRateLimit("yakuPractice")) return mobileRateLimited();
  const body = input.safeParse(await readJsonBody(request, 64 * 1024));
  if (!body.success) return mobileInvalidRequest();
  const hashes = body.data.excluded.map((key) =>
    createHash("sha256").update(key).digest("hex"),
  );
  const rows = await db
    .select({
      kind: problems.kind,
      schemaVersion: problems.schemaVersion,
      payload: problems.payload,
    })
    .from(problems)
    .innerJoin(facets, eq(facets.problemId, problems.id))
    .where(
      and(
        eq(problems.kind, "agari-score"),
        eq(problems.schemaVersion, ARCHIVE_SCHEMA_VERSION),
        eq(problems.identityVersion, ARCHIVE_IDENTITY_VERSION),
        eq(facets.scoringVersion, SCORING_VERSION),
        eq(facets.result, "scored"),
        arrayOverlaps(facets.yaku, body.data.ids.filter(isScoreYakuId)),
        hashes.length ? notInArray(problems.contentHash, hashes) : undefined,
      ),
    )
    .orderBy(sql`random()`)
    .limit(3);
  return mobileJson(rows);
}
export const OPTIONS = mobilePreflight;
