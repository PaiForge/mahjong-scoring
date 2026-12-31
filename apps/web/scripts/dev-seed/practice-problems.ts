/**
 * ローカル開発用の保存問題の投入
 * 保存問題シード
 *
 * 本日の問題（`src/lib/daily-problem/today.ts`）は `practice_problems` の行から
 * 選ぶ。手元の DB は空なので、そのままではダッシュボードの本日の問題が出ない。
 * 本日の問題の候補になる和了形の盤面（どのルール設定でも正解が同じで、役満でない
 * 手）を四麻と三麻の両方で固定で入れ、ログインするだけで確かめられるようにする。
 *
 * - 盤面は乱数に依らない固定値。どれも保存の検証と本日の問題の適格判定を通る
 *   （`src/lib/daily-problem/dev-seed-practice-problems.test.ts` が固定する）
 * - `created_at` は前日以前（当日に保存した行は候補にならないため）
 * - `source` は `web`。`content_hash` は本番の保存（`src/lib/practice-problems/archive.ts`）と
 *   同じ計算（`archiveIdentityInput` の SHA-256）の結果で、練習で同じ盤面を保存しても
 *   1 行に収まる。計算せずに値で持つのは、このスクリプトを動かす tsx（CommonJS）が
 *   core の index の引く ESM 専用のライブラリを読めないため。値が計算と一致することは
 *   テストが確かめる
 * - 冪等: 同じ盤面が既にあれば何もしない（`ON CONFLICT DO NOTHING`）。消して入れ直さない —
 *   本日の問題に使った行は `daily_problems` が参照していて消せない。すべて出し切ったら
 *   その日から「問題なし」になる（練習で保存した盤面も候補になる）
 */
// index ではなく定数だけのモジュールを読む（理由はモジュールの説明）
import {
  ARCHIVE_IDENTITY_VERSION,
  ARCHIVE_SCHEMA_VERSIONS,
  type AgariProblemPayload,
} from "@mahjong-scoring/core/problem/archive/types";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

import {
  practiceProblems,
  type NewPracticeProblem,
} from "../../src/lib/db/schema";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * シードの保存問題 1 行
 */
export interface SeedDailyProblem {
  /** 同一性の入力（`archiveIdentityInput`）の SHA-256 */
  readonly contentHash: string;
  /** 保存の検証で正規化した後の形の盤面 */
  readonly payload: AgariProblemPayload;
}

/**
 * 本日の問題の候補になる和了形の盤面（牌種 ID。0〜8 萬子・9〜17 筒子・18〜26 索子・
 * 27〜30 東南西北・31〜33 白發中）
 *
 * 符・翻・ツモ / ロン・副露・リーチの有無がばらけるように選んである。
 */
export const SEED_DAILY_PROBLEMS: readonly SeedDailyProblem[] = [
  {
    contentHash:
      "9534cb25f2377b4ae933ea0f1975a523d85237c4ede4eee7f079d0a4c9fd795c",
    payload: {
      hand: {
        closed: [3, 3, 12, 13, 14, 20, 21, 22],
        exposed: [
          { type: "chi", hais: [5, 6, 7], nakiHai: 5 },
          { type: "chi", hais: [22, 23, 24], nakiHai: 22 },
        ],
      },
      agariHai: 3,
      isTsumo: true,
      jikaze: 28,
      bakaze: 28,
      doraMarkers: [19],
      riichi: null,
    },
  },
  {
    contentHash:
      "56544e1b567ade919ba3f186d8ceb215712530d69e91e700d3bf54a270ed9e17",
    payload: {
      hand: {
        closed: [0, 1, 2, 18, 19, 19, 20, 20, 21, 22, 23, 24, 26, 26],
        exposed: [],
      },
      agariHai: 24,
      isTsumo: false,
      jikaze: 27,
      bakaze: 27,
      doraMarkers: [28],
      riichi: null,
    },
  },
  {
    contentHash:
      "295e16e96c826583fe18a4978222b00caffc382aa0d9e5415bfa94580b45e354",
    payload: {
      hand: {
        closed: [4, 4, 17, 17, 17, 22, 22, 22, 24, 24, 24],
        exposed: [{ type: "daiminkan", hais: [9, 9, 9, 9], from: "kamicha" }],
      },
      agariHai: 22,
      isTsumo: false,
      jikaze: 28,
      bakaze: 28,
      doraMarkers: [21, 0],
      riichi: null,
    },
  },
  {
    contentHash:
      "cec5c77e681e18409ede6ee887b9a52812bedb009c1f6382cd5cad56d55bf157",
    payload: {
      hand: {
        closed: [0, 1, 2, 6, 6, 13, 14, 15, 33, 33, 33],
        exposed: [{ type: "chi", hais: [15, 16, 17], nakiHai: 15 }],
      },
      agariHai: 6,
      isTsumo: true,
      jikaze: 27,
      bakaze: 27,
      doraMarkers: [15],
      riichi: null,
    },
  },
  {
    contentHash:
      "0cfd89f1fb0edc3bb8d8c06e608b89f2a5311576ad607232f36b9a80b2fed089",
    payload: {
      hand: {
        closed: [1, 1, 6, 7, 8, 12, 13, 14, 19, 19, 19, 21, 22, 23],
        exposed: [],
      },
      agariHai: 22,
      isTsumo: true,
      jikaze: 29,
      bakaze: 27,
      doraMarkers: [32],
      riichi: { uraDoraMarkers: [23] },
    },
  },
  {
    contentHash:
      "c6678516a9007291b5d4001dcac98ec2d79a353e14bec8ff14938214be89473c",
    payload: {
      hand: {
        closed: [4, 4, 4, 5, 5, 5, 9, 9, 9, 21, 21, 24, 24, 24],
        exposed: [],
      },
      agariHai: 5,
      isTsumo: false,
      jikaze: 28,
      bakaze: 28,
      doraMarkers: [24],
      riichi: null,
    },
  },
  {
    contentHash:
      "eb9bd2c49f8e3509ca73392f9ffcbaac29e048976eff0bfbb4fdaa3d0270f5e1",
    payload: {
      hand: {
        closed: [6, 7, 8, 10, 10, 10, 11, 12, 17, 17, 17, 31, 31, 31],
        exposed: [],
      },
      agariHai: 12,
      isTsumo: false,
      jikaze: 27,
      bakaze: 28,
      doraMarkers: [2],
      riichi: { uraDoraMarkers: [6] },
    },
  },
  {
    contentHash:
      "2ebda61f2d965452bb610740b13864bdccbd55cb63f8e76c7040b10715f90e25",
    payload: {
      hand: {
        closed: [2, 3, 4, 11, 12, 13, 13, 13, 22, 23, 24],
        exposed: [{ type: "pon", hais: [33, 33, 33], from: "kamicha" }],
      },
      agariHai: 22,
      isTsumo: true,
      jikaze: 28,
      bakaze: 27,
      doraMarkers: [5],
      riichi: null,
    },
  },
  {
    contentHash:
      "fc0a080d3528bc604e87223e6e175913f04622cbe4b5fb088307d6a288fd4774",
    payload: {
      hand: {
        closed: [0, 0, 0, 6, 7, 7, 7, 7, 8, 12, 12, 12, 19, 19],
        exposed: [],
      },
      agariHai: 12,
      isTsumo: true,
      jikaze: 28,
      bakaze: 27,
      doraMarkers: [9],
      riichi: { uraDoraMarkers: [31] },
    },
  },
  {
    contentHash:
      "7bf536150993c0f8f75a316c256e2ef31064b60daa9b24cb5597b5dd9b1fe7eb",
    payload: {
      hand: {
        closed: [1, 2, 3, 14, 15, 16, 19, 19, 19, 22, 22, 26, 26, 26],
        exposed: [],
      },
      agariHai: 2,
      isTsumo: true,
      jikaze: 29,
      bakaze: 27,
      doraMarkers: [25],
      riichi: null,
    },
  },
  {
    contentHash:
      "44e6003a029fd312eefc69bdf7ad725e5eccf1751698e0aebc3c0ef5dcb2ff3c",
    payload: {
      hand: {
        closed: [1, 2, 3, 4, 5, 6, 10, 11, 12, 12, 12, 31, 31, 31],
        exposed: [],
      },
      agariHai: 6,
      isTsumo: true,
      jikaze: 27,
      bakaze: 28,
      doraMarkers: [9],
      riichi: null,
    },
  },
];

/**
 * 三麻の本日の問題の候補になる和了形の盤面（牌種 ID は四麻と同じ。二萬〜八萬は無い）
 *
 * 三麻の盤面は四麻と同じ表に入り、`sanma`（抜いた北の枚数）を持つ。ツモ / ロン・副露・
 * 親 / 子・抜いた枚数がばらけるように選んである。
 */
export const SEED_SANMA_DAILY_PROBLEMS: readonly SeedDailyProblem[] = [
  // ロン / 副露 / 親 / 4 枚抜き
  {
    contentHash:
      "26e01a2deb8a318c8474328359d3db59387685f0cccf5a85fbd2c8d38f6753e1",
    payload: {
      hand: {
        closed: [9, 9, 9, 10, 10, 15, 16, 17, 32, 32, 32],
        exposed: [{ type: "ankan", hais: [19, 19, 19, 19] }],
      },
      jikaze: 27,
      bakaze: 28,
      doraMarkers: [8, 16],
      riichi: { uraDoraMarkers: [27, 10] },
      agariHai: 10,
      isTsumo: false,
      sanma: { nukiPeiCount: 4 },
    },
  },
  // ツモ / 副露 / 子 / 3 枚抜き
  {
    contentHash:
      "7b4ff91e17173a5d7221d09e020e47e0df2d545ef9349b6beb8d92068491a1a9",
    payload: {
      hand: {
        closed: [19, 19, 21, 22, 23, 23, 24, 25],
        exposed: [
          { type: "pon", hais: [29, 29, 29], from: "kamicha" },
          { type: "pon", hais: [8, 8, 8], from: "kamicha" },
        ],
      },
      jikaze: 29,
      bakaze: 27,
      doraMarkers: [14],
      riichi: null,
      agariHai: 21,
      isTsumo: true,
      sanma: { nukiPeiCount: 3 },
    },
  },
  // ツモ / 門前 / 親 / 3 枚抜き
  {
    contentHash:
      "7b330f813f960e12c15cc610d852bbf4119a78aa09c7fb32d62a332b05c329ed",
    payload: {
      hand: {
        closed: [14, 15, 16, 22, 23, 24, 24, 25, 25, 25, 26, 28, 28, 28],
        exposed: [],
      },
      jikaze: 27,
      bakaze: 28,
      doraMarkers: [17],
      riichi: null,
      agariHai: 16,
      isTsumo: true,
      sanma: { nukiPeiCount: 3 },
    },
  },
  // ロン / 副露 / 親 / 3 枚抜き
  {
    contentHash:
      "1541e06f9ee6662b0c09421566a69c34c13d0d7e124b86c39bd49129b7e92610",
    payload: {
      hand: {
        closed: [13, 13, 13, 22, 22, 29, 29, 29],
        exposed: [
          { type: "pon", hais: [19, 19, 19], from: "shimocha" },
          { type: "pon", hais: [11, 11, 11], from: "kamicha" },
        ],
      },
      jikaze: 27,
      bakaze: 27,
      doraMarkers: [29],
      riichi: null,
      agariHai: 13,
      isTsumo: false,
      sanma: { nukiPeiCount: 3 },
    },
  },
  // ツモ / 門前 / 子 / 2 枚抜き
  {
    contentHash:
      "adc38da3e6a0cd22284396d6465bf7af1a33c4590028a328f792f7d48c986294",
    payload: {
      hand: {
        closed: [9, 10, 10, 11, 11, 11, 11, 12, 13, 13, 13, 13, 14, 15],
        exposed: [],
      },
      jikaze: 29,
      bakaze: 28,
      doraMarkers: [25],
      riichi: null,
      agariHai: 11,
      isTsumo: true,
      sanma: { nukiPeiCount: 2 },
    },
  },
  // ロン / 門前 / 子 / 2 枚抜き
  {
    contentHash:
      "6333b7514dfd47c9a4fb1a16da2f2b334e08d60086fe14df4cea207dd1b9039d",
    payload: {
      hand: {
        closed: [10, 11, 12, 13, 13, 14, 15, 16, 21, 21, 21, 22, 23, 24],
        exposed: [],
      },
      jikaze: 29,
      bakaze: 27,
      doraMarkers: [12],
      riichi: null,
      agariHai: 13,
      isTsumo: false,
      sanma: { nukiPeiCount: 2 },
    },
  },
  // ツモ / 副露 / 親 / 0 枚抜き
  {
    contentHash:
      "99264b4904030796da71279b3804660cf80116b8d469f335883c0f06708eba6d",
    payload: {
      hand: {
        closed: [11, 11, 12, 13, 14, 14, 15, 16, 19, 20, 21],
        exposed: [{ type: "pon", hais: [15, 15, 15], from: "shimocha" }],
      },
      jikaze: 27,
      bakaze: 27,
      doraMarkers: [26],
      riichi: null,
      agariHai: 12,
      isTsumo: true,
      sanma: { nukiPeiCount: 0 },
    },
  },
  // ロン / 副露 / 子 / 0 枚抜き
  {
    contentHash:
      "e34a4585a27bcec99c8d5f89aa4cbd37c86674a3f3ecb905011c6624bf98bff9",
    payload: {
      hand: {
        closed: [13, 14, 15, 21, 21, 22, 23, 24],
        exposed: [
          { type: "pon", hais: [33, 33, 33], from: "kamicha" },
          { type: "pon", hais: [25, 25, 25], from: "shimocha" },
        ],
      },
      jikaze: 28,
      bakaze: 28,
      doraMarkers: [13],
      riichi: null,
      agariHai: 22,
      isTsumo: false,
      sanma: { nukiPeiCount: 0 },
    },
  },
  // ロン / 副露 / 親 / 2 枚抜き
  {
    contentHash:
      "7937a0b04f6d2dea34d60f78f3e982c3cb5e087bdf568cde840ae79ffff5dad6",
    payload: {
      hand: {
        closed: [18, 19, 20, 21, 21, 24, 25, 26],
        exposed: [
          { type: "pon", hais: [33, 33, 33], from: "kamicha" },
          { type: "ankan", hais: [29, 29, 29, 29] },
        ],
      },
      jikaze: 27,
      bakaze: 27,
      doraMarkers: [24, 25],
      riichi: null,
      agariHai: 25,
      isTsumo: false,
      sanma: { nukiPeiCount: 2 },
    },
  },
  // ロン / リーチ / 親 / 1 枚抜き
  {
    contentHash:
      "57fd088acf44c0ae53d4334bbbc1f253de8da9613d9d37571611b03311e1ad45",
    payload: {
      hand: {
        closed: [10, 11, 12, 12, 13, 14, 21, 21, 30, 30, 30, 33, 33, 33],
        exposed: [],
      },
      jikaze: 27,
      bakaze: 28,
      doraMarkers: [28],
      riichi: { uraDoraMarkers: [14] },
      agariHai: 33,
      isTsumo: false,
      sanma: { nukiPeiCount: 1 },
    },
  },
];

/** 盤面の一覧を、その保存形式の版の行にする（i 番目は `now` の (i + 1) 日前に保存） */
function seedRows(
  seeds: readonly SeedDailyProblem[],
  schemaVersion: number,
  now: Date,
): readonly NewPracticeProblem[] {
  return seeds.map(({ contentHash, payload }, index) => ({
    kind: "agari-score",
    schemaVersion,
    identityVersion: ARCHIVE_IDENTITY_VERSION,
    contentHash,
    payload,
    source: "web",
    createdAt: new Date(now.getTime() - (index + 1) * DAY_MS),
  }));
}

/**
 * 本日の問題の候補になる保存問題を入れる（同じ盤面があれば何もしない）
 * 保存問題投入
 *
 * @param now - 基準の時刻。`created_at` は形式ごとに、i 番目の盤面を `now` の (i + 1) 日前にする
 * @returns 宣言した盤面の数（既にあった行も数える）
 */
export async function seedPracticeProblems<
  TSchema extends Record<string, unknown>,
>(db: PostgresJsDatabase<TSchema>, now: Date = new Date()): Promise<number> {
  const rows = [
    ...seedRows(SEED_DAILY_PROBLEMS, ARCHIVE_SCHEMA_VERSIONS.yonma, now),
    ...seedRows(SEED_SANMA_DAILY_PROBLEMS, ARCHIVE_SCHEMA_VERSIONS.sanma, now),
  ];
  await db
    .insert(practiceProblems)
    .values(rows)
    .onConflictDoNothing({
      target: [
        practiceProblems.kind,
        practiceProblems.identityVersion,
        practiceProblems.contentHash,
      ],
    });
  return rows.length;
}
