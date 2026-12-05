import { withTransaction } from "./db.js";

const PUBLICATION_TYPES = new Set(["PUBLISHED", "REACTIVATED"]);

function isNewer(blockNumber, logIndex, rowBlock, rowLogIndex) {
  const storedBlock = Number(rowBlock);
  const storedLog = Number(rowLogIndex);
  return (
    blockNumber > storedBlock ||
    (blockNumber === storedBlock && logIndex > storedLog)
  );
}

function isPublication(type) {
  return PUBLICATION_TYPES.has(type);
}

export async function applyEvent(pool, event) {
  return withTransaction(pool, async (client) => {
    const inserted = await client.query(
      `INSERT INTO catalog_events
         (idempotency_key, dataset_id, event_type, owner, block_number,
          transaction_index, log_index, tx_hash, payload)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING idempotency_key`,
      [
        event.idempotencyKey,
        event.datasetId,
        event.type,
        event.owner,
        event.blockNumber,
        event.transactionIndex,
        event.logIndex,
        event.txHash,
        event,
      ]
    );

    if (inserted.rowCount === 0) {
      return { applied: false, duplicate: true, ignored: false };
    }

    const existing = await client.query(
      `SELECT state_block, state_log_index, metadata_block, metadata_log_index
         FROM datasets
        WHERE id = $1
        FOR UPDATE`,
      [event.datasetId]
    );
    const row = existing.rows[0];
    const publication = isPublication(event.type);

    if (!row) {
      const metadata = publication ? event.metadata : {};
      const metadataBlock = publication ? event.blockNumber : 0;
      const metadataLogIndex = publication ? event.logIndex : -1;
      await client.query(
        `INSERT INTO datasets
           (id, owner, price_wei, active, metadata, state_block,
            state_log_index, metadata_block, metadata_log_index, last_tx_hash)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          event.datasetId,
          event.owner,
          event.priceWei,
          event.active,
          metadata,
          event.blockNumber,
          event.logIndex,
          metadataBlock,
          metadataLogIndex,
          event.txHash,
        ]
      );
      return { applied: true, duplicate: false, ignored: false };
    }

    const stateIsNewer = isNewer(
      event.blockNumber,
      event.logIndex,
      row.state_block,
      row.state_log_index
    );

    if (!stateIsNewer) {
      if (
        publication &&
        isNewer(
          event.blockNumber,
          event.logIndex,
          row.metadata_block,
          row.metadata_log_index
        )
      ) {
        await client.query(
          `UPDATE datasets
              SET metadata = $2, metadata_block = $3, metadata_log_index = $4,
                  updated_at = now()
            WHERE id = $1`,
          [event.datasetId, event.metadata, event.blockNumber, event.logIndex]
        );
      }
      return { applied: false, duplicate: false, ignored: true };
    }

    const metadataIsNewer =
      publication &&
      isNewer(
        event.blockNumber,
        event.logIndex,
        row.metadata_block,
        row.metadata_log_index
      );

    if (metadataIsNewer) {
      await client.query(
        `UPDATE datasets
            SET owner = $2, price_wei = $3, active = $4, metadata = $5,
                state_block = $6, state_log_index = $7,
                metadata_block = $6, metadata_log_index = $7,
                last_tx_hash = $8, updated_at = now()
          WHERE id = $1`,
        [
          event.datasetId,
          event.owner,
          event.priceWei,
          event.active,
          event.metadata,
          event.blockNumber,
          event.logIndex,
          event.txHash,
        ]
      );
    } else {
      await client.query(
        `UPDATE datasets
            SET owner = $2, price_wei = $3, active = $4,
                state_block = $5, state_log_index = $6,
                last_tx_hash = $7, updated_at = now()
          WHERE id = $1`,
        [
          event.datasetId,
          event.owner,
          event.priceWei,
          event.active,
          event.blockNumber,
          event.logIndex,
          event.txHash,
        ]
      );
    }

    return { applied: true, duplicate: false, ignored: false };
  });
}

export async function readDataset(pool, datasetId) {
  const result = await pool.query(
    `SELECT id, owner, price_wei, active, metadata,
            state_block, state_log_index
       FROM datasets
      WHERE id = $1`,
    [datasetId]
  );
  const row = result.rows[0];
  if (!row) return null;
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
