import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EditorToolDock, { EDITOR_TOOL_ORDER } from "../EditorToolDock";

describe("EditorToolDock", () => {
  it("shows the complete requested tool order", () => {
    render(<EditorToolDock enabled activeLabel={null} onSelectAction={() => undefined} />);
    const dock = within(screen.getByRole("navigation", { name: "Menu editor video" }));
    const labels = dock.getAllByRole("button").map((button) => button.textContent?.trim());
    expect(labels).toEqual(EDITOR_TOOL_ORDER);
  });

  it("opens a real editor panel when a supported tool is selected", async () => {
    const user = userEvent.setup();
    const onSelectAction = vi.fn();
    render(<EditorToolDock enabled activeLabel={null} onSelectAction={onSelectAction} />);
    await user.click(screen.getByRole("button", { name: "Trim" }));
    expect(onSelectAction).toHaveBeenCalledWith("trim", "Trim");
  });

  it("does not enable unavailable features as fake controls", () => {
    render(<EditorToolDock enabled activeLabel={null} onSelectAction={() => undefined} />);
    expect(screen.getByRole("button", { name: "Animasi" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Playback" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Mirror" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Latar belakang" })).toBeEnabled();
    expect(screen.getByText(/Animasi, mirror, reverse, dan latar warna\/gambar belum tersedia/)).toBeInTheDocument();
  });

  it("disables every tool until media is selected", () => {
    render(<EditorToolDock enabled={false} activeLabel={null} onSelectAction={() => undefined} />);
    for (const label of EDITOR_TOOL_ORDER) {
      expect(screen.getByRole("button", { name: label })).toBeDisabled();
    }
  });
});
