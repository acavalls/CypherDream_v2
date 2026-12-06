import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PublishStep1Result } from "@/lib/dataset-pipeline";
import type { DatasetPublishJobController } from "@/hooks/useDatasetPublishJob";
import DatasetUploadStep from "./DatasetUploadStep";

const RESULT: PublishStep1Result = {
  jobId: "job-1",
  datasetId: `0x${"ab".repeat(32)}`,
  directoryCid: "QmVvGZ1BsHubjry5zXF5UKb8fN9c4tpnj39xYrUyAcPAVZ",
  manifest: {
    schemaVersion: "1.0",
    seed: "seed-1",
    encryption: {
      algorithm: "AES-256-GCM",
      keyBytes: 32,
      ivBytes: 16,
      tagBytes: 16,
      partSizeBytes: 4,
      partNamePattern: "part_%04d.txt",
      partCount: 3,
      plaintextBytes: 10,
    },
  },
  anchored: true,
  keyHex: "11".repeat(32),
  ivBaseHex: "22".repeat(16),
};

function makeJob(
  overrides: Partial<DatasetPublishJobController> = {}
): DatasetPublishJobController {
  return {
    status: "idle",
    progress: null,
    error: null,
    result: null,
    isRunning: false,
    start: vi.fn(async () => {}),
    retry: vi.fn(async () => {}),
    cancel: vi.fn(),
    reset: vi.fn(),
    confirmKeysSaved: vi.fn(async () => {}),
    ...overrides,
  };
}

function selectFile(name = "dataset.txt") {
  const file = new File(["abcdefghij"], name, { lastModified: 1 });
  fireEvent.change(screen.getByLabelText("Dataset file"), {
    target: { files: [file] },
  });
  return file;
}

describe("DatasetUploadStep (FR-011/FR-017/FR-018)", () => {
  it("requires a file and a non-empty seed with visible alerts", () => {
    const job = makeJob();
    render(<DatasetUploadStep job={job} />);
    fireEvent.click(screen.getByRole("button", { name: "Upload & encrypt" }));
    expect(screen.getByRole("alert").textContent).toBe(
      "Select a dataset file."
    );
    expect(job.start).not.toHaveBeenCalled();

    selectFile();
    fireEvent.click(screen.getByRole("button", { name: "Upload & encrypt" }));
    expect(screen.getByRole("alert").textContent).toBe(
      "Seed cannot be empty."
    );
    expect(job.start).not.toHaveBeenCalled();
  });

  it("starts the job with the selected file and seed", () => {
    const job = makeJob();
    render(<DatasetUploadStep job={job} />);
    const file = selectFile("genome.txt");
    fireEvent.change(screen.getByLabelText("Seed"), {
      target: { value: "seller-seed" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Upload & encrypt" }));
    expect(job.start).toHaveBeenCalledWith(file, "seller-seed");
  });

  it("shows per-part progress and allows cancelling while running", () => {
    const job = makeJob({
      status: "uploading",
      isRunning: true,
      progress: { processedParts: 1, totalParts: 3, bytes: 4 },
    });
    render(<DatasetUploadStep job={job} />);
    expect(screen.getByText(/Part 1 of 3/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(job.cancel).toHaveBeenCalledTimes(1);
  });

  it("shows a visible error and offers retry", () => {
    const job = makeJob({ status: "failed", error: "Kubo is down" });
    render(<DatasetUploadStep job={job} />);
    expect(screen.getByRole("alert").textContent).toContain("Kubo is down");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(job.retry).toHaveBeenCalledTimes(1);
  });

  it("shows key and IV and clears them only after explicit confirmation", async () => {
    const onComplete = vi.fn();
    const job = makeJob({
      status: "awaiting_key_confirmation",
      result: RESULT,
    });
    const { rerender } = render(
      <DatasetUploadStep job={job} onComplete={onComplete} />
    );

    expect(
      (screen.getByLabelText("Encryption key") as HTMLInputElement).value
    ).toBe(RESULT.keyHex);
    expect((screen.getByLabelText("Base IV") as HTMLInputElement).value).toBe(
      RESULT.ivBaseHex
    );

    const confirm = screen.getByRole("button", {
      name: "Confirm keys saved",
    }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);

    fireEvent.click(
      screen.getByLabelText("I have saved the encryption key and the base IV")
    );
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);
    expect(job.confirmKeysSaved).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(onComplete).toHaveBeenCalledWith(
        expect.objectContaining({ datasetId: RESULT.datasetId })
      )
    );

    rerender(
      <DatasetUploadStep
        job={makeJob({
          status: "completed",
          result: { ...RESULT, keyHex: "", ivBaseHex: "" },
        })}
        onComplete={onComplete}
      />
    );
    expect(screen.queryByLabelText("Encryption key")).toBeNull();
    expect(screen.queryByLabelText("Base IV")).toBeNull();
  });
});
