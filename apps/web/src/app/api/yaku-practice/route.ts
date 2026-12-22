import { createHash } from "node:crypto";
import {
  ARCHIVE_IDENTITY_VERSION,
  ARCHIVE_SCHEMA_VERSION,
  FU_VALUES,
  SCORING_VERSION,
  isScoreYakuId,
} from "@mahjong-scoring/core";
import { ScoreLevel } from "@mahjong-scoring/core/core/constants";
import { MACHI_TYPES } from "@mahjong-scoring/core/score/machi-fu";
import { and, eq, sql, notInArray } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  practiceProblems as problems,
  practiceProblemFacets as facets,
} from "@/lib/db";
import { facetConditionSql } from "@/lib/practice-problems/facet-condition-sql";
import { readJsonBody } from "@/lib/request-body";
import { enforceIpRateLimit } from "@/lib/rate-limit-ip";
import {
  mobileJson,
  mobileInvalidRequest,
  mobileRateLimited,
  mobilePreflight,
} from "@/lib/mobile-api/response";

/**
 * 条件は役・合計符・待ちの形で、指定した項目を AND で結ぶ（features の `PracticeQuery`）。
 * `ids` だけの形はストアに出ている版のアプリが送るので、必須の項目を足さない。
 * 条件の無い要求は、保存問題を無条件に配る口になるので拒否する。
 */
const input = z
  .object({
    ids: z.array(z.string().refine(isScoreYakuId)).min(1).max(16).optional(),
    fu: z
      .number()
      .refine((value) => FU_VALUES.some((fu) => fu === value))
      .optional(),
    machi: z
      .string()
      .refine((value) => MACHI_TYPES.some((machi) => machi === value))
      .optional(),
    excluded: z.array(z.string().max(1024)).max(100),
  })
  .refine(
    ({ ids, fu, machi }) =>
      ids !== undefined || fu !== undefined || machi !== undefined,
  );

/** 匿名でも使える生成素材。利用者や保存元の列は返さない。
 * 通常の端末生成と同じく、採用するたびに別途 agari-score の出題許可を取る。 */
export async function POST(request: Request) {
  if (await enforceIpRateLimit("yakuPractice")) return mobileRateLimited();
  const body = input.safeParse(await readJsonBody(request, 64 * 1024));
  if (!body.success) return mobileInvalidRequest();
  const { ids, fu, machi } = body.data;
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
        // 符の題材は満貫未満に限る（理由は features の `practiceQueryMatches`）
        facetConditionSql({
          yakuAny: ids?.filter(isScoreYakuId),
          fuEq: fu,
          scoreLevelIn: fu === undefined ? undefined : [ScoreLevel.Normal],
          machiIn:
            machi === undefined
              ? undefined
              : MACHI_TYPES.filter((value) => value === machi),
        }),
        hashes.length ? notInArray(problems.contentHash, hashes) : undefined,
      ),
    )
    .orderBy(sql`random()`)
    .limit(3);
  return mobileJson(rows);
}
export const OPTIONS = mobilePreflight;
