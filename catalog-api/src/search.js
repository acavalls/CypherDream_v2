// S-06 catalog search (server side). Reproduces the legacy two-mode semantics
// (RN-39/RN-40) over the standard metadata written by S-02:
//   - total   = intersection (AND) of the non-empty criteria;
//   - partial = deduplicated union (OR) of the non-empty criteria;
//   - empty criteria do not filter;
//   - zero criteria return the active catalog (A-58, business decision
//     2026-12-06) in both modes;
//   - exact equality, no case normalization; owner is lowercased.
// Only active datasets are visible. Results are paginated with a stable order.

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

const TYPES = new Set(["genomics", "imaging"]);
const MODES = new Set(["total", "partial"]);

const COMMON_FIELDS = new Set(["owner"]);
const TYPE_FIELDS = {
  genomics: new Set(["format", "sex", "age", "country"]),
  imaging: new Set(["modality", "anatomy", "device", "resolution"]),
};

// Allowlisted JSON path per criterion (never interpolate user input).
const FIELD_PATHS = {
  format: ["format"],
  sex: ["sex", "code"],
  age: ["age"],
  country: ["country"],
  modality: ["modality", "code"],
  anatomy: ["anatomy", "code"],
  device: ["device", "manufacturer"],
  resolution: ["resolution"],
};

export class SearchParamError extends Error {
  constructor(message) {
    super(message);
    this.name = "SearchParamError";
  }
}

function readParam(searchParams, key) {
  if (searchParams instanceof URLSearchParams) {
    return searchParams.get(key);
  }
  const value = searchParams?.[key];
  return value === undefined ? null : value;
}

function parseIntParam(name, raw, fallback, min, max) {
  if (raw === null || raw === undefined || raw === "") return fallback;
  if (!/^[0-9]+$/.test(String(raw))) {
    throw new SearchParamError(`${name} must be an integer`);
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new SearchParamError(`${name} must be between ${min} and ${max}`);
  }
  return value;
}

export function parseSearchParams(searchParams) {
  const rawType = readParam(searchParams, "type");
  let type = null;
  if (rawType !== null && rawType !== "") {
    if (!TYPES.has(rawType)) {
      throw new SearchParamError("type must be genomics or imaging");
    }
    type = rawType;
  }

  const rawMode = readParam(searchParams, "mode");
  const mode = rawMode === null || rawMode === "" ? "total" : rawMode;
  if (!MODES.has(mode)) {
    throw new SearchParamError("mode must be total or partial");
  }

  const page = parseIntParam(
    "page",
    readParam(searchParams, "page"),
    1,
    1,
    Number.MAX_SAFE_INTEGER
  );
  const pageSize = parseIntParam(
    "pageSize",
    readParam(searchParams, "pageSize"),
    DEFAULT_PAGE_SIZE,
    1,
    MAX_PAGE_SIZE
  );

  const allowed = type
    ? new Set([...COMMON_FIELDS, ...TYPE_FIELDS[type]])
    : new Set([
        ...COMMON_FIELDS,
        ...TYPE_FIELDS.genomics,
        ...TYPE_FIELDS.imaging,
      ]);

  const criteria = {};
  for (const field of [...Object.keys(FIELD_PATHS), "owner"]) {
    if (!allowed.has(field)) continue;
    const raw = readParam(searchParams, field);
    if (raw === null) continue;
    const value = String(raw).trim();
    if (value === "") continue;
    criteria[field] = value;
  }

  return { type, mode, page, pageSize, criteria };
}

function jsonTextExpression(path) {
  if (path.length === 1) {
    return `metadata->>'${path[0]}'`;
  }
  const prefix = path.slice(0, -1).map((part) => `'${part}'`).join("->");
  return `metadata->${prefix}->>'${path[path.length - 1]}'`;
}

function mapRow(row) {
  return {
    id: row.id,
    owner: row.owner,
    priceWei: String(row.price_wei),
    active: row.active,
    metadata: row.metadata,
    stateBlock: Number(row.state_block),
    stateLogIndex: Number(row.state_log_index),
  };
}

export async function searchDatasets(pool, searchParams) {
  const { type, mode, page, pageSize, criteria } = parseSearchParams(searchParams);

  const values = [];
  const where = ["active = true"];

  if (type) {
    values.push(type);
    where.push(`metadata->>'type' = $${values.length}`);
  }

  const predicates = [];
  for (const [field, value] of Object.entries(criteria)) {
    if (field === "owner") {
      values.push(value.toLowerCase());
      predicates.push(`owner = $${values.length}`);
      continue;
    }
    const path = FIELD_PATHS[field];
    if (!path) continue;
    values.push(value);
    predicates.push(`${jsonTextExpression(path)} = $${values.length}`);
  }

  if (predicates.length > 0) {
    const joiner = mode === "partial" ? " OR " : " AND ";
    where.push(`(${predicates.join(joiner)})`);
  }

  const whereSql = where.join(" AND ");

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS count FROM datasets WHERE ${whereSql}`,
    values
  );
  const total = Number(countResult.rows[0]?.count ?? 0);

  const offset = (page - 1) * pageSize;
  const listResult = await pool.query(
    `SELECT id, owner, price_wei, active, metadata, state_block, state_log_index
       FROM datasets
      WHERE ${whereSql}
      ORDER BY updated_at DESC, id ASC
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, pageSize, offset]
  );

  return { items: listResult.rows.map(mapRow), total, page, pageSize };
}
