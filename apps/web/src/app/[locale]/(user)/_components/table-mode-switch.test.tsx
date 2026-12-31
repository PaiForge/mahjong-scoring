import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { useTableModeStore } from "@/app/_hooks/use-table-mode";
import { useAuth as mockUseAuth } from "@/test/auth-context-mock";

import { HeaderBrand } from "./header-brand";
import { TableModeContent } from "./table-mode-content";
import { TableModeSwitch } from "./table-mode-switch";
import { YonmaOnlyNotice } from "./yonma-only-notice";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock("next/image", async () => await import("@/test/next-image-mock"));
vi.mock(
  "@/app/_contexts/auth-context",
  async () => await import("@/test/auth-context-mock"),
);

function renderAll() {
  return render(
    <>
      <HeaderBrand />
      <TableModeSwitch />
      <TableModeContent yonma={<p>四麻の中身</p>} sanma={<p>三麻の中身</p>} />
      <YonmaOnlyNotice subject="practice" />
    </>,
  );
}

const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("四麻 / 三麻の切り替え", () => {
  beforeEach(() => {
    useTableModeStore.setState(useTableModeStore.getInitialState(), true);
    mockUseAuth.mockReturnValue({ user: { id: "u1" }, isLoading: false });
  });

  it("既定は四麻で、札も注記も出さない", () => {
    renderAll();

    expect(screen.getByText("四麻の中身")).toBeDefined();
    expect(screen.queryByText("三麻の中身")).toBeNull();
    expect(screen.queryByText("sanma.badge")).toBeNull();
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("三麻に切り替えると、中身・札・四麻だけの画面の注記がその場で替わり、四麻へ戻せる", () => {
    renderAll();

    press("tableFormat.sanma");
    expect(screen.getByText("三麻の中身")).toBeDefined();
    expect(screen.queryByText("四麻の中身")).toBeNull();
    expect(screen.getByText("sanma.badge")).toBeDefined();
    expect(screen.getByRole("note").textContent).toBe(
      "tableFormat.yonmaOnlyPractice",
    );

    press("tableFormat.yonma");
    expect(screen.getByText("四麻の中身")).toBeDefined();
    expect(screen.queryByText("sanma.badge")).toBeNull();
  });
});
