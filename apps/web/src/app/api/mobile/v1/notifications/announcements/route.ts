import { handleReadUnreadAnnouncements } from "@/lib/mobile-api/notifications";
import { mobilePreflight } from "@/lib/mobile-api/response";

/** まだ読んでいないお知らせの slug を返す（アプリ向け。本体は `handleReadUnreadAnnouncements`） */
export function GET(request: Request) {
  return handleReadUnreadAnnouncements(request);
}

export const OPTIONS = mobilePreflight;
