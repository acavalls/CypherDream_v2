import { useState } from "react";
import { useBuyerDownload } from "@/hooks/useBuyerDownload";
import PrivateKeyModal from "@/components/catalog/PrivateKeyModal";
import { Button } from "@/components/ui/button";

// S-05 buyer download (FR-012/FR-015, A-19). Always uses the single
// private-key modal (A-27); the same flow serves active and closed
// purchases whenever the delivery exists. Warns when the browser can only
// assemble the file in memory.

export interface BuyerDownloadDialogProps {
  datasetId: string;
}

function suggestedFileName(datasetId: string): string {
  return `dataset-${datasetId.replace(/^0x/i, "").slice(0, 12)}.bin`;
}

export default function BuyerDownloadDialog({
  datasetId,
}: BuyerDownloadDialogProps) {
  const download = useBuyerDownload();
  const [open, setOpen] = useState(false);

  const submit = async (privateKeyHex: string) => {
    try {
      await download.start({
        id: datasetId,
        fileName: suggestedFileName(datasetId),
        privateKeyHex,
      });
      setOpen(false);
    } catch {
      // The error is shown inside the modal while it stays open.
    }
  };

  return (
    <div className="mt-3">
      {!open ? (
        <Button
          size="sm"
          variant="outline"
          disabled={download.isRunning}
          onClick={() => {
            download.reset();
            setOpen(true);
          }}
        >
          Download dataset
        </Button>
      ) : null}

      <PrivateKeyModal
        open={open}
        busy={download.isRunning}
        error={download.error}
        onSubmit={submit}
        onCancel={() => {
          setOpen(false);
          download.reset();
        }}
      />

      {download.isRunning ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {download.progress
            ? `Downloading ${download.progress.processedParts}/${download.progress.totalParts} parts…`
            : "Preparing the download…"}
        </p>
      ) : null}

      {download.result ? (
        <div className="mt-2 text-xs text-muted-foreground">
          <p>
            Download complete: {download.result.partCount} parts,{" "}
            {download.result.bytesWritten} bytes written.
          </p>
          {download.result.warning ? (
            <p role="status" className="mt-1 text-destructive">
              {download.result.warning}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
