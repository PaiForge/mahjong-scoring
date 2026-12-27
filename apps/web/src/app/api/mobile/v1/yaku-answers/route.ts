import { mobilePreflight } from "@/lib/mobile-api/response";
import {
  handleReadYakuAnswers,
  handleRecordYakuAnswer,
} from "@/lib/mobile-api/yaku-answers";

/** 本人の役の解答の集計を返す（アプリ向け。本体は `handleReadYakuAnswers`） */
export function GET(request: Request) {
  return handleReadYakuAnswers(request);
}

/** 役の解答を記録する（アプリ向け。本体は `handleRecordYakuAnswer`） */
export function POST(request: Request) {
  return handleRecordYakuAnswer(request);
}

export const OPTIONS = mobilePreflight;
