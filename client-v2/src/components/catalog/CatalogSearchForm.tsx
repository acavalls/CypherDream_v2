import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  SEARCH_FIELDS,
  type DatasetType,
  type SearchCriteria,
  type SearchField,
  type SearchMode,
} from "@/lib/catalog-search";

export interface SearchSubmission {
  type: DatasetType;
  mode: SearchMode;
  criteria: SearchCriteria;
}

export interface CatalogSearchFormProps {
  initialType?: DatasetType;
  initialMode?: SearchMode;
  onSearch: (submission: SearchSubmission) => void;
}

const TYPE_LABELS: Record<DatasetType, string> = {
  genomics: "Genomics",
  imaging: "Imaging",
};

function inputType(field: SearchField): string {
  if (field.kind === "number") return "number";
  return "text";
}

export default function CatalogSearchForm({
  initialType = "genomics",
  initialMode = "total",
  onSearch,
}: CatalogSearchFormProps) {
  const [type, setType] = useState<DatasetType>(initialType);
  const [mode, setMode] = useState<SearchMode>(initialMode);
  const [values, setValues] = useState<Record<string, string>>({});

  const fields = SEARCH_FIELDS[type];

  function setField(key: string, value: string) {
    setValues((previous) => ({ ...previous, [key]: value }));
  }

  function changeType(next: DatasetType) {
    setType(next);
    setValues({});
  }

  function buildCriteria(): SearchCriteria {
    const criteria: SearchCriteria = {};
    for (const field of fields) {
      const value = (values[field.key] ?? "").trim();
      if (value.length > 0) {
        criteria[field.key] = value;
      }
    }
    return criteria;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch({ type, mode, criteria: buildCriteria() });
  }

  function clear() {
    setValues({});
    setMode("total");
    onSearch({ type, mode: "total", criteria: {} });
  }

  return (
    <form
      aria-label="Catalog search"
      data-testid="catalog-search-form"
      className="space-y-4"
      onSubmit={submit}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="text-sm font-medium" htmlFor="search-type">
            Type
          </label>
          <select
            id="search-type"
            aria-label="Type"
            className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            value={type}
            onChange={(event) => changeType(event.target.value as DatasetType)}
          >
            <option value="genomics">{TYPE_LABELS.genomics}</option>
            <option value="imaging">{TYPE_LABELS.imaging}</option>
          </select>
        </div>

        <label className="flex items-end gap-2 pb-2 text-sm font-medium">
          <input
            type="checkbox"
            aria-label="Partial match"
            className="h-4 w-4"
            checked={mode === "partial"}
            onChange={(event) =>
              setMode(event.target.checked ? "partial" : "total")
            }
          />
          Partial match
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => {
          const id = `search-${field.key}`;
          if (field.kind === "select" && field.options) {
            return (
              <div key={field.key}>
                <label className="text-sm font-medium" htmlFor={id}>
                  {field.label}
                </label>
                <select
                  id={id}
                  aria-label={field.label}
                  className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                  value={values[field.key] ?? ""}
                  onChange={(event) => setField(field.key, event.target.value)}
                >
                  <option value="">Any</option>
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            );
          }
          return (
            <div key={field.key}>
              <label className="text-sm font-medium" htmlFor={id}>
                {field.label}
              </label>
              <input
                id={id}
                aria-label={field.label}
                className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                type={inputType(field)}
                min={field.kind === "number" ? 0 : undefined}
                placeholder={
                  field.kind === "address"
                    ? "0x… (40 hex characters)"
                    : undefined
                }
                value={values[field.key] ?? ""}
                onChange={(event) => setField(field.key, event.target.value)}
              />
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit">Search</Button>
        <Button type="button" variant="outline" onClick={clear}>
          Clear
        </Button>
      </div>
    </form>
  );
}
