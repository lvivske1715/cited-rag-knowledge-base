import type { Transaction } from 'sequelize';
import { Document, DocumentFile, sequelize } from '../models';
import { withTenant } from '../utils/withTenant';
import { type Chunk, chunkDocument } from './chunker';
import { type Embedder, getEmbedder, passageText, toVectorLiteral } from './embeddings';
import { parseDocument } from './parsers';

const EMBED_BATCH_SIZE = 32;
const INSERT_BATCH_SIZE = 50;

export class IngestionError extends Error {}

async function embedChunks(embedder: Embedder, chunks: Chunk[]) {
  const vectors: number[][] = [];

  for (let i = 0; i < chunks.length; i += EMBED_BATCH_SIZE) {
    const batch = chunks.slice(i, i + EMBED_BATCH_SIZE);

    vectors.push(...(await embedder.embed(batch.map(passageText), 'passage')));
  }

  return vectors;
}

export async function processDocument(documentId: string): Promise<void> {
  // The queue only knows document ids; the owning organization scopes everything after this.
  const owner = await Document.findByPk(documentId, { attributes: ['id', 'organizationId'] });

  if (!owner) {
    return;
  }

  const scoped = <T>(work: (transaction: Transaction) => Promise<T>) =>
    withTenant(owner.organizationId, work);
  const loaded = await scoped(async (transaction) => {
    const doc = await Document.findByPk(documentId, { transaction });
    const data = await DocumentFile.findByPk(documentId, { transaction });

    if (!doc || !data) {
      return null;
    }

    await doc.update({ status: 'processing', error: null }, { transaction });

    return { document: doc, file: data };
  });

  if (!loaded) {
    return;
  }

  const { document, file } = loaded;

  try {
    const parsed = await parseDocument(file.data, document.fileType);
    const chunks = chunkDocument(parsed.pages);

    if (chunks.length === 0) {
      throw new IngestionError(
        document.fileType === 'pdf'
          ? 'No text found. Scanned PDFs need OCR before upload.'
          : 'The file contains no text.',
      );
    }

    const embedder = getEmbedder();
    const vectors = await embedChunks(embedder, chunks);

    await scoped(async (transaction) => {
      await sequelize.query('DELETE FROM document_chunks WHERE document_id = $1', {
        bind: [document.id],
        transaction,
      });

      for (let i = 0; i < chunks.length; i += INSERT_BATCH_SIZE) {
        const batch = chunks.slice(i, i + INSERT_BATCH_SIZE);
        const bind: unknown[] = [];
        const rows = batch.map((chunk, j) => {
          const values = [
            document.organizationId,
            document.id,
            chunk.index,
            chunk.heading,
            chunk.content,
            chunk.pageStart,
            chunk.pageEnd,
            embedder.model,
            toVectorLiteral(vectors[i + j]!),
          ];
          const offset = bind.push(...values) - values.length;
          const placeholders = values.map((_, k) => `$${offset + k + 1}`);

          return `(${placeholders.join(', ')}::vector)`;
        });

        await sequelize.query(
          `INSERT INTO document_chunks
             (organization_id, document_id, chunk_index, heading, content,
              page_start, page_end, embedding_model, embedding)
           VALUES ${rows.join(', ')}`,
          { bind, transaction },
        );
      }

      await document.update(
        {
          status: 'ready',
          title: parsed.title?.slice(0, 300) || document.title,
          pageCount: parsed.pageCount,
          chunkCount: chunks.length,
          processedAt: new Date(),
        },
        { transaction },
      );
    });
  } catch (err) {
    console.error(`Ingestion failed for document ${document.id}:`, err);
    await scoped((transaction) =>
      document.update(
        {
          status: 'failed',
          // Only our own messages reach users; library errors may leak internals.
          error: err instanceof IngestionError ? err.message : 'The file could not be processed.',
        },
        { transaction },
      ),
    );
  }
}
