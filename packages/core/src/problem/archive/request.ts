import { type TableFormat } from "../../rules/sanma";
import {
  ARCHIVE_SCHEMA_VERSIONS,
  type AgariProblemPayload,
  type PracticeProblemArchiveRequest,
} from "./types";

/**
 * 和了形の盤面の対局の形式
 * 盤面の形式
 *
 * 形式を決めるのは盤面だけ（`sanma` の欄があれば三麻）。見ている人のモードや URL
 * からは決めない。
 */
export function tableFormatOfPayload(
  payload: Readonly<Pick<AgariProblemPayload, "sanma">>,
): TableFormat {
  return payload.sanma === undefined ? "yonma" : "sanma";
}

/**
 * 和了形の盤面から保存の要求を組む
 * 和了形問題保存要求構築
 *
 * 保存形式の版は盤面の形式から決める。版を呼び出し側に書かせると、三麻の盤面に
 * 四麻の版を付けた要求（検証で落ちる）ができる。
 */
export function agariArchiveRequest(
  payload: AgariProblemPayload,
): PracticeProblemArchiveRequest {
  return {
    kind: "agari-score",
    schemaVersion: ARCHIVE_SCHEMA_VERSIONS[tableFormatOfPayload(payload)],
    payload,
  };
}
