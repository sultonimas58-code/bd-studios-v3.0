import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EditorToolDock, { EDITOR_TOOL_ORDER } from "../EditorToolDock";

describe("EditorToolDock", () => {
  it("shows the requested tool order exactly", () => {
    render(<EditorToolDock enabled onSelectAction={() => undefined} />);
    const dock = within(screen.getByRole("navigation", { name: "Menu editor video" }));
    const labels = dock.getAllByRole("button").map((button) => button.textContent?.trim());
    expect(labels).toEqual(EDITOR_TOOL_ORDER);
  });

  it("opens a real editor panel when a supported tool is selected", async () => {
    const user = userEvent.setup();
    const onSelectAction = vi.fn();
    render(<EditorToolDock enabled onSelectAction={onSelectAction} />);

    await user.click(screen.getByRole("button", { name: "Trim" }));
    expect(onSelectAction).toHaveBeenCalledWith("trim");
  });

  it("keeps unsupported animation visibly disabled instead of pretending it works", () => {
    render(<EditorToolDock enabled onSelectAction={() => undefined} />);
    expect(screen.getByRole("button", { name: /Animasi/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Latar belakang/ })).toBeEnabled();
    expect(screen.getByText(/Animasi serta latar warna\/gambar belum tersedia/)).toBeInTheDocument();
  });

  it("disables the editing tools until media is selected", () => {
    render(<EditorToolDock enabled={false} onSelectAction={() => undefined} />);
    for (const label of EDITOR_TOOL_ORDER) {
      expect(screen.getByRole("button", { name: new RegExp(label) })).toBeDisabled();
    }
  });
});
