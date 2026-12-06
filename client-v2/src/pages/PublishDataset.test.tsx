import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DatasetPublishJobController } from "@/hooks/useDatasetPublishJob";
import type { PublishStep1Result } from "@/lib/dataset-pipeline";

const h = vi.hoisted(() => ({
  job: { current: null as unknown },
  mutation: {
    mutate: vi.fn(),
    isPending: false,
    error: null as Error | null,
    isSuccess: false,
    data: null as { txHash: string } | null,
  },
}));

vi.mock("@/session", () => ({
  useSession: () => ({
    state: "connected",
    message: null,
    account: `0x${"ab".repeat(20)}`,
    canWrite: true,
    provider: null,
    signer: null,
    retry: () => {},
  }),
}));

vi.mock("@/hooks/useRoles", () => ({
  useRoles: () => ({
    data: { role: "vendor" },
    isLoading: false,
    isError: false,
    error: null,
  }),
}));

vi.mock("@/hooks/useCatalogMutations", () => ({
  useCatalogMutations: () => ({
    publish: h.mutation,
    republish: {},
    updatePrice: {},
    remove: {},
  }),
}));

vi.mock("@/hooks/useOutboxSync", () => ({
  useOutboxSync: () => {},
}));

vi.mock("@/hooks/useDatasetPublishJob", () => ({
  useDatasetPublishJob: () => h.job.current,
}));

import PublishDataset from "./PublishDataset";

const RESULT: PublishStep1Result = {
  jobId: "job-1",
  datasetId: `0x${"cd".repeat(32)}`,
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

function renderPage() {
  return render(
    <MemoryRouter>
      <PublishDataset />
    </MemoryRouter>
  );
}

beforeEach(() => {
  h.mutation.mutate.mockReset();
  h.mutation.isPending = false;
  h.mutation.error = null;
  h.mutation.isSuccess = false;
  h.mutation.data = null;
});

describe("PublishDataset two-step flow (FR-019/FR-020, SC-007)", () => {
  it("carries the step-1 identifier read-only into the S-02 form and publishes it", async () => {
    h.job.current = makeJob({
      status: "awaiting_key_confirmation",
      result: RESULT,
    });
    renderPage();

    fireEvent.click(
      screen.getByLabelText("I have saved the encryption key and the base IV")
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm keys saved" }));

    const idInput = (await screen.findByLabelText(
      "Dataset ID"
    )) as HTMLInputElement;
    expect(idInput.value).toBe(RESULT.datasetId);
    expect(idInput.readOnly).toBe(true);

    fireEvent.change(screen.getByLabelText("Price (ETH)"), {
      target: { value: "0.07" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Publish dataset" }));

    expect(h.mutation.mutate).toHaveBeenCalledTimes(1);
    expect(h.mutation.mutate.mock.calls[0][0]).toMatchObject({
      id: RESULT.datasetId,
      price: "0.07",
    });
  });

  it("does not create a catalog record when the upload step fails", () => {
    h.job.current = makeJob({ status: "failed", error: "Kubo is down" });
    renderPage();

    expect(screen.getByRole("alert").textContent).toContain("Kubo is down");
    expect(h.mutation.mutate).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Dataset ID")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      (h.job.current as DatasetPublishJobController).retry
    ).toHaveBeenCalledTimes(1);
  });
});
