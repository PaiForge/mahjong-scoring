/**
 * 問題の種別が既知の値か
 *
 * 管理画面は DB の値を辞書のラベルで出し、未知の値（後から足した値を古い辞書で読む等）は
 * 生の文字列のまま出す。`t()` に未知のキーを渡さないための判定。理由・出した画面・段階の
 * 判定は一覧と同じ場所（features の `problem-report.ts`）にある。
 */
import { ARCHIVE_KINDS, type ArchiveKind } from "@mahjong-scoring/core";

export function isKnownKind(value: string): value is ArchiveKind {
  return ARCHIVE_KINDS.some((kind) => kind === value);
}
