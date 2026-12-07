import { usePaused } from "@/hooks/usePaused";

// S-09 (FR-008; research R6): global emergency notice. It is mounted once
// in App and shown on every route, including read-only mode (the state is
// read through the public provider). A blocked mutation must never look
// like a silent success (A-47).

export default function PausedBanner() {
  const { state, isLoading } = usePaused();

  if (state === "active") return null;

  if (state === "paused") {
    return (
      <div
        role="alert"
        className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900"
      >
        <div className="mx-auto max-w-5xl">
          <strong>Market paused.</strong> Mutations (publish, buy, deliver,
          authorize, collect) are disabled until the owner unpauses. Reads and
          the catalogue remain available.
        </div>
      </div>
    );
  }

  if (isLoading) return null;

  return (
    <div
      role="alert"
      className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900"
    >
      <div className="mx-auto max-w-5xl">
        <strong>Market status could not be confirmed.</strong> Mutations are
        disabled until the pause state can be read.
      </div>
    </div>
  );
}
