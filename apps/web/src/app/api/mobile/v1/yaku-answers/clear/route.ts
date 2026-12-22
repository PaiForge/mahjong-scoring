import { mobilePreflight } from "@/lib/mobile-api/response";
import { handleClearYakuAnswers } from "@/lib/mobile-api/yaku-answers";

/** 本人の役の解答の記録をすべて消す（アプリ向け。本体は `handleClearYakuAnswers`） */
export function POST(request: Request) {
  return handleClearYakuAnswers(request);
}

export const OPTIONS = mobilePreflight;
