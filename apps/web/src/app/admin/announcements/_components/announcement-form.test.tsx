import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { messages } from "@mahjong-scoring/messages/ja";
import { afterEach, describe, expect, it, vi } from "vitest";

const { mockCreate, mockUpdate } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockUpdate: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("../_actions/create-announcement", () => ({
  createAnnouncement: mockCreate,
}));
vi.mock("../_actions/update-announcement", () => ({
  updateAnnouncement: mockUpdate,
}));

import { AnnouncementForm } from "./announcement-form";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const NOTIFY = "会員の通知に未読として表示する";

function renderForm(props: Parameters<typeof AnnouncementForm>[0]) {
  render(
    <NextIntlClientProvider locale="ja" messages={messages}>
      <AnnouncementForm {...props} />
    </NextIntlClientProvider>,
  );
}

const PUBLISHED = {
  slug: "news",
  title: "題",
  content: "本文",
  locale: "ja",
  status: "published",
  publishedAt: "2026-12-26T09:00",
  pinned: false,
};

describe("会員の通知に未読として表示する", () => {
  it("下書きでは出さず、初めて公開にしたら入った状態で出して一緒に送る", async () => {
    mockCreate.mockResolvedValue({ success: true, id: "a1" });
    renderForm({ mode: "create", memberNotice: "unpublished" });
    expect(screen.queryByLabelText(NOTIFY)).toBeNull();

    fireEvent.change(screen.getByDisplayValue("下書き"), {
      target: { value: "published" },
    });
    expect(screen.getByLabelText(NOTIFY)).toHaveProperty("checked", true);

    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    await waitFor(() =>
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ status: "published", notifyMembers: true }),
      ),
    );
  });

  it("もう公開しているお知らせの編集では、外した状態で出す", async () => {
    mockUpdate.mockResolvedValue({ success: true, id: "a1" });
    renderForm({
      mode: "edit",
      announcementId: "a1",
      defaultValues: PUBLISHED,
      memberNotice: "published",
    });
    expect(screen.getByLabelText(NOTIFY)).toHaveProperty("checked", false);

    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith(
        "a1",
        expect.objectContaining({ notifyMembers: false }),
      ),
    );
  });

  it("送信済みなら、チェックの代わりに表示済みと伝える", () => {
    renderForm({
      mode: "edit",
      announcementId: "a1",
      defaultValues: PUBLISHED,
      memberNotice: "sent",
    });
    expect(screen.queryByLabelText(NOTIFY)).toBeNull();
    expect(screen.getByText(/未読として表示済みです/)).toBeTruthy();
  });
});
