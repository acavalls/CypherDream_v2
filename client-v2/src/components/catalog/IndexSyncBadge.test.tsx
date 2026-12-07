import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import IndexSyncBadge from "./IndexSyncBadge";

describe("IndexSyncBadge", () => {
  it("renders the six synchronization states", () => {
    const cases = [
      { state: "synced", label: "Synced" },
      { state: "pending", label: "Pending index" },
      { state: "needs-signature", label: "Needs signature" },
      { state: "failed", label: "Failed" },
      { state: "not-sent", label: "Not sent" },
      { state: "not-indexed", label: "Not indexed" },
    ] as const;
    for (const { state, label } of cases) {
      const { unmount } = render(<IndexSyncBadge state={state} />);
      const badge = screen.getByRole("status");
      expect(badge.textContent).toBe(label);
      expect(badge.getAttribute("data-state")).toBe(state);
      unmount();
    }
  });

  it("exposes the error message as a title", () => {
    render(
      <IndexSyncBadge state="failed" message="invalid signature (401)" />
    );
    expect(screen.getByRole("status").getAttribute("title")).toBe(
      "invalid signature (401)"
    );
  });
});
