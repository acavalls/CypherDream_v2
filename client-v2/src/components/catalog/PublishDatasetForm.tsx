import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { normalizeDatasetId } from "@/lib/identifier";
import { parseEthToWei } from "@/lib/price";
import {
  ANATOMY_CODES,
  DEVICE_MANUFACTURERS,
  GENOMICS_FORMATS,
  MODALITY_CODES,
  SEX_CODES,
  validateMetadata,
  type DatasetMetadata,
  type GenomicsMetadata,
  type ImagingMetadata,
} from "@/lib/catalog-metadata";

export interface PublishFormValue {
  id: string;
  price: string;
  metadata: DatasetMetadata;
}

export interface PublishDatasetFormProps {
  onSubmit: (value: PublishFormValue) => void;
  busy: boolean;
  error?: string | null;
  submitLabel?: string;
  defaultDatasetId?: string;
}

type DatasetType = "genomics" | "imaging";

export default function PublishDatasetForm({
  onSubmit,
  busy,
  error,
  submitLabel = "Publish dataset",
  defaultDatasetId = "",
}: PublishDatasetFormProps) {
  const [datasetId, setDatasetId] = useState(defaultDatasetId);
  const [price, setPrice] = useState("");
  const [type, setType] = useState<DatasetType>("genomics");
  const [format, setFormat] = useState<(typeof GENOMICS_FORMATS)[number]>("VCF");
  const [sexCode, setSexCode] = useState(SEX_CODES[1].code);
  const [modalityCode, setModalityCode] = useState(MODALITY_CODES[0].code);
  const [anatomyCode, setAnatomyCode] = useState(ANATOMY_CODES[0].code);
  const [manufacturer, setManufacturer] = useState("");
  const [resolution, setResolution] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  function buildMetadata(): DatasetMetadata {
    if (type === "genomics") {
      const sex = SEX_CODES.find((code) => code.code === sexCode) ?? SEX_CODES[0];
      const metadata: GenomicsMetadata = {
        schemaVersion: "1.0",
        type: "genomics",
        format,
        sex,
      };
      return metadata;
    }
    const modality =
      MODALITY_CODES.find((code) => code.code === modalityCode) ??
      MODALITY_CODES[0];
    const anatomy =
      ANATOMY_CODES.find((code) => code.code === anatomyCode) ?? ANATOMY_CODES[0];
    const metadata: ImagingMetadata = {
      schemaVersion: "1.0",
      type: "imaging",
      format: "DICOM",
      modality,
      anatomy,
    };
    if (manufacturer) {
      metadata.device = {
        manufacturer: manufacturer as (typeof DEVICE_MANUFACTURERS)[number],
      };
    }
    if (resolution.trim()) {
      metadata.resolution = resolution.trim();
    }
    return metadata;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const problems: string[] = [];
    const id = datasetId.trim();
    try {
      normalizeDatasetId(id);
    } catch (idError) {
      problems.push(
        idError instanceof Error ? idError.message : String(idError)
      );
    }
    try {
      parseEthToWei(price);
    } catch (priceError) {
      problems.push(
        priceError instanceof Error ? priceError.message : String(priceError)
      );
    }
    const metadata = buildMetadata();
    problems.push(...validateMetadata(metadata));
    if (problems.length > 0) {
      setLocalError(problems[0]);
      return;
    }
    setLocalError(null);
    onSubmit({ id, price: price.trim(), metadata });
  }

  return (
    <form className="space-y-4" onSubmit={submit} aria-label="Publish dataset">
      <div>
        <label className="text-sm font-medium" htmlFor="dataset-id">
          Dataset ID
        </label>
        <input
          id="dataset-id"
          aria-label="Dataset ID"
          className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm read-only:bg-muted/40"
          placeholder="0x… (64 hex characters)"
          value={datasetId}
          readOnly={Boolean(defaultDatasetId)}
          onChange={(event) => setDatasetId(event.target.value)}
        />
      </div>

      <div>
        <label className="text-sm font-medium" htmlFor="dataset-price">
          Price (ETH)
        </label>
        <input
          id="dataset-price"
          aria-label="Price (ETH)"
          className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
          placeholder="0.07"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
        />
      </div>

      <div>
        <label className="text-sm font-medium" htmlFor="dataset-type">
          Type
        </label>
        <select
          id="dataset-type"
          aria-label="Type"
          className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
          value={type}
          onChange={(event) => setType(event.target.value as DatasetType)}
        >
          <option value="genomics">Genomics</option>
          <option value="imaging">Imaging</option>
        </select>
      </div>

      {type === "genomics" ? (
        <>
          <div>
            <label className="text-sm font-medium" htmlFor="genomics-format">
              Format
            </label>
            <select
              id="genomics-format"
              aria-label="Format"
              className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
              value={format}
              onChange={(event) =>
                setFormat(event.target.value as (typeof GENOMICS_FORMATS)[number])
              }
            >
              {GENOMICS_FORMATS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="genomics-sex">
              Sex
            </label>
            <select
              id="genomics-sex"
              aria-label="Sex"
              className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
              value={sexCode}
              onChange={(event) => setSexCode(event.target.value)}
            >
              {SEX_CODES.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.display}
                </option>
              ))}
            </select>
          </div>
        </>
      ) : (
        <>
          <div>
            <label className="text-sm font-medium" htmlFor="imaging-modality">
              Modality
            </label>
            <select
              id="imaging-modality"
              aria-label="Modality"
              className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
              value={modalityCode}
              onChange={(event) => setModalityCode(event.target.value)}
            >
              {MODALITY_CODES.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.display}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="imaging-anatomy">
              Anatomy
            </label>
            <select
              id="imaging-anatomy"
              aria-label="Anatomy"
              className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
              value={anatomyCode}
              onChange={(event) => setAnatomyCode(event.target.value)}
            >
              {ANATOMY_CODES.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.display}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="imaging-device">
              Device manufacturer
            </label>
            <select
              id="imaging-device"
              aria-label="Device manufacturer"
              className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
              value={manufacturer}
              onChange={(event) => setManufacturer(event.target.value)}
            >
              <option value="">Not specified</option>
              {DEVICE_MANUFACTURERS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="imaging-resolution">
              Resolution
            </label>
            <input
              id="imaging-resolution"
              aria-label="Resolution"
              className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
              placeholder="512×512"
              value={resolution}
              onChange={(event) => setResolution(event.target.value)}
            />
          </div>
        </>
      )}

      <Button type="submit" disabled={busy}>
        {submitLabel}
      </Button>

      {localError ? (
        <p role="alert" className="text-sm text-destructive">
          {localError}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}
