import { RETRIEVAL_CANDIDATES, RETRIEVAL_TOP_K, RRF_K } from '../constants/chat';
import type { DocumentFileType } from '../constants/documents';
import { getEmbedder, toVectorLiteral } from '../ingestion/embeddings';
import { sequelize } from '../models';
import { withTenant } from '../utils/withTenant';

export interface RetrievedPassage {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  fileType: DocumentFileType;
  chunkIndex: number;
  heading: string | null;
  content: string;
  pageStart: number | null;
  pageEnd: number | null;
  score: number;
  similarity: number | null;
  vectorRank: number | null;
  textRank: number | null;
}

const HYBRID_SEARCH_SQL = `
  WITH vector_hits AS (
    SELECT id, row_number() OVER (ORDER BY distance) AS rank, 1 - distance AS similarity
    FROM (
      SELECT c.id, c.embedding <=> $2::vector AS distance
      FROM document_chunks c
      WHERE c.organization_id = $1 AND c.embedding_model = $3
      ORDER BY distance
      LIMIT $5
    ) nearest
  ),
  text_query AS (
    SELECT replace(plainto_tsquery('english', $4)::text, '&', '|')::tsquery AS query
  ),
  text_hits AS (
    SELECT id, row_number() OVER (ORDER BY rank_cd DESC, distance) AS rank
    FROM (
      -- Short OR queries often tie on rank_cd; closeness in meaning breaks the tie, where a
      -- random id would reshuffle results on every re-index.
      SELECT c.id, ts_rank_cd(c.search_vector, q.query) AS rank_cd, c.embedding <=> $2::vector AS distance
      FROM document_chunks c, text_query q
      WHERE c.organization_id = $1 AND c.search_vector @@ q.query
      ORDER BY rank_cd DESC, distance
      LIMIT $5
    ) matches
  ),
  fused AS (
    SELECT id, sum(1.0 / ($6 + rank)) AS score
    FROM (SELECT id, rank FROM vector_hits UNION ALL SELECT id, rank FROM text_hits) hits
    GROUP BY id
  )
  SELECT
    c.id AS "chunkId",
    c.document_id AS "documentId",
    d.title AS "documentTitle",
    d.file_type AS "fileType",
    c.chunk_index AS "chunkIndex",
    c.heading,
    c.content,
    c.page_start AS "pageStart",
    c.page_end AS "pageEnd",
    f.score::float AS score,
    v.similarity::float AS similarity,
    v.rank::int AS "vectorRank",
    t.rank::int AS "textRank"
  FROM fused f
  JOIN document_chunks c ON c.id = f.id
  JOIN documents d ON d.id = c.document_id
  LEFT JOIN vector_hits v ON v.id = f.id
  LEFT JOIN text_hits t ON t.id = f.id
  WHERE d.organization_id = $1 AND d.status = 'ready'
  ORDER BY f.score DESC, v.rank NULLS LAST, t.rank
  LIMIT $7
`;

export function searchPassages(organizationId: string, query: string) {
  return hybridSearch(organizationId, query, RETRIEVAL_TOP_K);
}

export function rankCandidates(organizationId: string, query: string) {
  return hybridSearch(organizationId, query, RETRIEVAL_CANDIDATES * 2);
}

async function hybridSearch(
  organizationId: string,
  query: string,
  limit: number,
): Promise<RetrievedPassage[]> {
  const embedder = getEmbedder();
  const [vector] = await embedder.embed([query], 'query');

  return withTenant(organizationId, async (transaction) => {
    // Without iterative scans, HNSW returns its ef_search nearest rows *before* the tenant
    // filter, which can leave a small tenant with no vector hits at all.
    await sequelize.query('SET LOCAL hnsw.iterative_scan = relaxed_order', { transaction });

    const [rows] = await sequelize.query(HYBRID_SEARCH_SQL, {
      bind: [
        organizationId,
        toVectorLiteral(vector!),
        embedder.model,
        query,
        RETRIEVAL_CANDIDATES,
        RRF_K,
        limit,
      ],
      transaction,
    });

    return rows as RetrievedPassage[];
  });
}
