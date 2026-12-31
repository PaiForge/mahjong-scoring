import { handleIssueProblemPermalink } from "@/lib/mobile-api/problem-permalink";
import { mobilePreflight } from "@/lib/mobile-api/response";

/** 問題の公開 URL を発行する（アプリ向け。本体は `handleIssueProblemPermalink`） */
export function POST(request: Request) {
  return handleIssueProblemPermalink(request);
}

export const OPTIONS = mobilePreflight;
