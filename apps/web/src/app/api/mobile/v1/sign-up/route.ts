import { mobilePreflight } from "@/lib/mobile-api/response";
import { handleMobileSignUp } from "@/lib/mobile-api/sign-up";

/** メールアドレスとパスワードで登録する（アプリ向け。本体は `handleMobileSignUp`） */
export function POST(request: Request) {
  return handleMobileSignUp(request);
}

export const OPTIONS = mobilePreflight;
