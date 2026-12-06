import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import type { DatasetPublishJobController } from "@/hooks/useDatasetPublishJob";
import type { PublishStep1Result } from "@/lib/dataset-pipeline";

export interface DatasetUploadStepProps {
  job: DatasetPublishJobController;
  onComplete?: (result: PublishStep1Result) => void;
}

const INPUT_CLASS =
  "mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm read-only:bg-muted/40";

export default function DatasetUploadStep({
  job,
  onComplete,
}: DatasetUploadStepProps) {
  const [file, setFile] = useState<File | null>(null);
  const [seed, setSeed] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [savedConfirmed, setSavedConfirmed] = useState(false);

  const showKeys =
    job.status === "awaiting_key_confirmation" && job.result !== null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setLocalError("Select a dataset file.");
      return;
    }
    if (seed.trim() === "") {
      setLocalError("Seed cannot be empty.");
      return;
    }
    setLocalError(null);
    void job.start(file, seed);
  }

  async function confirmKeysSaved() {
    const completed = job.result;
    if (!completed) {
      return;
    }
    await job.confirmKeysSaved();
    onComplete?.({ ...completed, keyHex: "", ivBaseHex: "" });
  }

  return (
    <div className="space-y-4">
      <form className="space-y-4" aria-label="Dataset upload" onSubmit={submit}>
        <div>
          <label className="text-sm font-medium" htmlFor="dataset-file">
            Dataset file
          </label>
          <input
            id="dataset-file"
            aria-label="Dataset file"
            className={INPUT_CLASS}
            type="file"
            disabled={job.isRunning}
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </div>
        <div>
          <label className="text-sm font-medium" htmlFor="dataset-seed">
            Seed
          </label>
          <input
            id="dataset-seed"
            aria-label="Seed"
            className={INPUT_CLASS}
            type="text"
            placeholder="Required, twice the same seed resumes the job"
            value={seed}
            disabled={job.isRunning}
            onChange={(event) => setSeed(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={job.isRunning}>
            Upload &amp; encrypt
          </Button>
          {job.isRunning ? (
            <Button type="button" variant="outline" onClick={() => job.cancel()}>
              Cancel
            </Button>
          ) : null}
          {job.status === "failed" ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => void job.retry()}
            >
              Retry
            </Button>
          ) : null}
        </div>
      </form>

      {job.progress ? (
        <p role="status" className="text-sm text-muted-foreground">
          Part {job.progress.processedParts} of {job.progress.totalParts} ·{" "}
          {job.progress.bytes} bytes
        </p>
      ) : null}

      {localError ? (
        <p role="alert" className="text-sm text-destructive">
          {localError}
        </p>
      ) : null}
      {job.error ? (
        <p role="alert" className="text-sm text-destructive">
          {job.error}
        </p>
      ) : null}

      {showKeys && job.result ? (
        <div className="space-y-3 rounded-md border border-border p-3">
          <p className="text-sm">
            Save the encryption key and the base IV. They will not be shown
            again; the buyer needs them to decrypt the dataset.
          </p>
          <div>
            <label className="text-sm font-medium" htmlFor="dataset-key">
              Encryption key
            </label>
            <input
              id="dataset-key"
              aria-label="Encryption key"
              className={INPUT_CLASS}
              readOnly
              value={job.result.keyHex}
            />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="dataset-iv">
              Base IV
            </label>
            <input
              id="dataset-iv"
              aria-label="Base IV"
              className={INPUT_CLASS}
              readOnly
              value={job.result.ivBaseHex}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={savedConfirmed}
              onChange={(event) => setSavedConfirmed(event.target.checked)}
            />
            I have saved the encryption key and the base IV
          </label>
          <Button
            type="button"
            disabled={!savedConfirmed}
            onClick={() => void confirmKeysSaved()}
          >
            Confirm keys saved
          </Button>
        </div>
      ) : null}

      {job.status === "completed" && job.result ? (
        <p role="status" className="text-sm text-muted-foreground">
          Dataset ready: {job.result.datasetId}. Anchored:{" "}
          {job.result.anchored ? "yes" : "no"}.
        </p>
      ) : null}
      {job.status === "cancelled" ? (
        <p role="status" className="text-sm text-muted-foreground">
          Upload cancelled. The local job state was cleared.
        </p>
      ) : null}
    </div>
  );
}
