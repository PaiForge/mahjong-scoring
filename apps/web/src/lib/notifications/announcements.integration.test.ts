// @vitest-environment node
import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createIsolatedSchemaTestDb } from "../db/isolated-schema-test-db";
import {
  accountDeletions,
  announcements,
  notifications,
  profiles,
} from "../db/schema";
import { ACCOUNT_DELETIONS_MIGRATIONS } from "../db/test-migrations";

const testDb = createIsolatedSchemaTestDb({
  prefix: "announcement_unread",
  migrations: [
    "20260401054551_create_profiles_table.sql",
    "20260528084207_create_announcements_table.sql",
    "20260625030803_add_bio_and_social_to_profiles.sql",
    "20260823102421_add_hidden_from_leaderboard_to_profiles.sql",
    "20261002125751_create_notifications.sql",
    ...ACCOUNT_DELETIONS_MIGRATIONS,
  ],
});

/** 対象の関数が読む `db` を、この実行だけのスキーマの接続に差し替える */
vi.mock("@/lib/db", async () => ({
  ...(await import("../db/schema")),
  get db() {
    return testDb.db();
  },
}));

const {
  hasNotifiedAnnouncement,
  listUnreadAnnouncementSlugs,
  markAllAnnouncementsRead,
  markAnnouncementRead,
  notifyMembersOnce,
} = await import("./announcements");
const {
  countUnreadNotifications,
  listNotifications,
  markAllNotificationsRead,
} = await import("./queries");

async function createMember(
  overrides: Partial<typeof profiles.$inferInsert> = {},
): Promise<string> {
  const id = randomUUID();
  await testDb
    .db()
    .insert(profiles)
    .values({ id, username: `user-${id}`, ...overrides });
  return id;
}

async function createAnnouncement(
  slug: string,
  {
    locale = "ja",
    status = "published",
  }: { readonly locale?: string; readonly status?: string } = {},
) {
  const [row] = await testDb
    .db()
    .insert(announcements)
    .values({
      slug,
      locale,
      status,
      title: slug,
      content: slug,
      publishedAt: new Date("2026-12-01T00:00:00Z"),
    })
    .returning();
  return row;
}

function notify(announcement: { readonly id: string; readonly slug: string }) {
  return testDb.db().transaction((tx) => notifyMembersOnce(tx, announcement));
}

describe.skipIf(!process.env.BILLING_TEST_DATABASE_URL)(
  "お知らせの未読（実 DB）",
  () => {
    beforeAll(() => testDb.setup());
    beforeEach(() =>
      testDb.clear([
        "notifications",
        "announcements",
        "account_deletions",
        "profiles",
      ]),
    );
    afterAll(() => testDb.close());

    it("会員全員に 1 件ずつ付き、利用停止・退会済み・退会処理中の人には付かない", async () => {
      const members = [await createMember(), await createMember()];
      await createMember({ bannedAt: new Date() });
      await createMember({ deletedAt: new Date() });
      const leaving = await createMember();
      await testDb.db().insert(accountDeletions).values({ userId: leaving });
      const news = await createAnnouncement("news");

      expect(await notify(news)).toBe(2);

      const rows = await testDb.db().select().from(notifications);
      expect(rows.map((row) => row.userId).toSorted()).toEqual(
        members.toSorted(),
      );
      expect(rows[0]).toMatchObject({
        type: "announcement",
        targetType: "announcement",
        targetId: news.id,
        metadata: {},
        readAt: null,
      });
    });

    it("送信済みなら、別の言語版からでも付け直さない", async () => {
      const member = await createMember();
      const ja = await createAnnouncement("news");
      const en = await createAnnouncement("news", { locale: "en" });
      expect(await hasNotifiedAnnouncement(testDb.db(), "news")).toBe(false);

      expect(await notify(ja)).toBe(1);
      expect(await hasNotifiedAnnouncement(testDb.db(), "news")).toBe(true);
      await markAnnouncementRead(member, "news");

      expect(await notify(en)).toBeUndefined();
      expect(await listUnreadAnnouncementSlugs(member, "ja")).toEqual([]);
    });

    it("保存が失敗して巻き戻れば、未読も付かない", async () => {
      const member = await createMember();
      const news = await createAnnouncement("news");

      await expect(
        testDb.db().transaction(async (tx) => {
          await notifyMembersOnce(tx, news);
          throw new Error("保存の失敗");
        }),
      ).rejects.toThrow("保存の失敗");

      expect(await listUnreadAnnouncementSlugs(member, "ja")).toEqual([]);
    });

    it("画面の言語の一覧に並ぶお知らせだけを未読に数える", async () => {
      const member = await createMember();
      await notify(await createAnnouncement("ja-only"));
      await notify(await createAnnouncement("both"));
      await createAnnouncement("both", { locale: "en" });
      await createAnnouncement("ja-only", { locale: "en", status: "draft" });

      expect(
        (await listUnreadAnnouncementSlugs(member, "ja")).toSorted(),
      ).toEqual(["both", "ja-only"]);
      expect(await listUnreadAnnouncementSlugs(member, "en")).toEqual(["both"]);
    });

    it("下書きに戻したお知らせは未読に数えず、公開し直すと数える", async () => {
      const member = await createMember();
      const news = await createAnnouncement("news");
      await notify(news);
      const setStatus = (status: string) =>
        testDb
          .db()
          .update(announcements)
          .set({ status })
          .where(eq(announcements.id, news.id));

      await setStatus("draft");
      expect(await listUnreadAnnouncementSlugs(member, "ja")).toEqual([]);
      await setStatus("published");
      expect(await listUnreadAnnouncementSlugs(member, "ja")).toEqual(["news"]);
    });

    it("1 件の既読化は本人のその slug だけに効き、2 回目は何も変えない", async () => {
      const [reader, other] = [await createMember(), await createMember()];
      await notify(await createAnnouncement("news"));
      await notify(await createAnnouncement("other-news"));

      expect(await markAnnouncementRead(reader, "news")).toBe(true);
      expect(await markAnnouncementRead(reader, "news")).toBe(false);
      expect(await markAnnouncementRead(reader, "missing")).toBe(false);

      expect(await listUnreadAnnouncementSlugs(reader, "ja")).toEqual([
        "other-news",
      ]);
      expect(await listUnreadAnnouncementSlugs(other, "ja")).toHaveLength(2);
    });

    it("全既読化は画面の言語に並ぶ分だけで、並ばない未読は残す", async () => {
      const member = await createMember();
      await notify(await createAnnouncement("ja-only"));
      await notify(await createAnnouncement("both"));
      await createAnnouncement("both", { locale: "en" });

      await markAllAnnouncementsRead(member, "en");
      expect(await listUnreadAnnouncementSlugs(member, "ja")).toEqual([
        "ja-only",
      ]);
      await markAllAnnouncementsRead(member, "ja");
      expect(await listUnreadAnnouncementSlugs(member, "ja")).toEqual([]);
    });

    it("「あなた宛て」の一覧・件数・全既読化は、お知らせの未読に触らない", async () => {
      const member = await createMember();
      await notify(await createAnnouncement("news"));
      await testDb.db().insert(notifications).values({
        userId: member,
        type: "plan_expired",
        targetType: "purchase",
        targetId: randomUUID(),
      });

      expect(await countUnreadNotifications(member)).toBe(1);
      expect(
        (await listNotifications(member, 1)).items.map((item) => item.type),
      ).toEqual(["plan_expired"]);
      await markAllNotificationsRead(member);

      expect(await countUnreadNotifications(member)).toBe(0);
      expect(await listUnreadAnnouncementSlugs(member, "ja")).toEqual(["news"]);
    });
  },
);
