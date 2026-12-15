import { createHash } from 'node:crypto';
import path from 'node:path';
import { type IncludeOptions, Op, type Transaction, type WhereOptions } from 'sequelize';
import {
  type DocumentFileType,
  type DocumentStatus,
  type DocumentStatusFilter,
} from '../constants/documents';
import { detectFileType } from '../ingestion/fileType';
import { ingestionQueue } from '../ingestion/queue';
import { Document, DocumentChunk, DocumentFile, sequelize, type User } from '../models';
import { HttpError } from '../utils/HttpError';
import { withTenant } from '../utils/withTenant';

export interface PublicDocument {
  id: string;
  title: string;
  filename: string;
  fileType: DocumentFileType;
  sizeBytes: number;
  status: DocumentStatus;
  error: string | null;
  pageCount: number | null;
  chunkCount: number;
  uploadedBy: { id: string; name: string } | null;
  createdAt: Date;
  processedAt: Date | null;
}

export interface PublicChunk {
  id: string;
  index: number;
  heading: string | null;
  content: string;
  pageStart: number | null;
  pageEnd: number | null;
}

export interface LibraryStats {
  documents: number;
  ready: number;
  inProgress: number;
  failed: number;
  chunks: number;
  pages: number;
}

export interface UploadRejection {
  filename: string;
  reason: string;
}

const uploaderInclude: IncludeOptions = { association: 'uploadedBy', attributes: ['id', 'name'] };

export function toPublicDocument(document: Document): PublicDocument {
  return {
    id: document.id,
    title: document.title,
    filename: document.filename,
    fileType: document.fileType,
    sizeBytes: document.sizeBytes,
    status: document.status,
    error: document.error,
    pageCount: document.pageCount,
    chunkCount: document.chunkCount,
    uploadedBy: document.uploadedBy
      ? { id: document.uploadedBy.id, name: document.uploadedBy.name }
      : null,
    createdAt: document.createdAt,
    processedAt: document.processedAt,
  };
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

async function findOwnDocument(organizationId: string, id: string, transaction: Transaction) {
  const document = await Document.findOne({
    where: { id, organizationId },
    include: [uploaderInclude],
    transaction,
  });

  if (!document) {
    throw new HttpError(404, 'Document not found', 'DOCUMENT_NOT_FOUND');
  }

  return document;
}

async function queryLibraryStats(
  organizationId: string,
  transaction: Transaction,
): Promise<LibraryStats> {
  const [row] = (await sequelize.query(
    `SELECT
       count(*)::int                                                AS documents,
       count(*) FILTER (WHERE status = 'ready')::int                AS ready,
       count(*) FILTER (WHERE status IN ('queued', 'processing'))::int AS "inProgress",
       count(*) FILTER (WHERE status = 'failed')::int               AS failed,
       coalesce(sum(chunk_count) FILTER (WHERE status = 'ready'), 0)::int AS chunks,
       coalesce(sum(page_count) FILTER (WHERE status = 'ready'), 0)::int  AS pages
     FROM documents
     WHERE organization_id = $1`,
    { bind: [organizationId], plain: false, raw: true, transaction },
  )) as unknown as [LibraryStats[]];

  return row[0]!;
}

export function getLibraryStats(organizationId: string) {
  return withTenant(organizationId, (transaction) =>
    queryLibraryStats(organizationId, transaction),
  );
}

export interface ListDocumentsParams {
  page: number;
  limit: number;
  search?: string;
  status?: DocumentStatusFilter;
}

export async function listDocuments(organizationId: string, params: ListDocumentsParams) {
  const { page, limit, search, status } = params;
  const where: WhereOptions<Document> = { organizationId };

  if (status) {
    Object.assign(where, { status: status === 'indexing' ? ['queued', 'processing'] : status });
  }

  if (search) {
    const pattern = `%${escapeLike(search)}%`;

    Object.assign(where, {
      [Op.or]: [{ title: { [Op.iLike]: pattern } }, { filename: { [Op.iLike]: pattern } }],
    });
  }

  const { rows, count, stats } = await withTenant(organizationId, async (transaction) => ({
    ...(await Document.findAndCountAll({
      where,
      include: [uploaderInclude],
      order: [
        ['createdAt', 'DESC'],
        ['id', 'ASC'],
      ],
      limit,
      offset: (page - 1) * limit,
      transaction,
    })),
    stats: await queryLibraryStats(organizationId, transaction),
  }));

  return {
    documents: rows.map(toPublicDocument),
    total: count,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(count / limit)),
    stats,
  };
}

export async function getDocument(organizationId: string, id: string) {
  const { document, chunks } = await withTenant(organizationId, async (transaction) => {
    const doc = await findOwnDocument(organizationId, id, transaction);

    return {
      document: doc,
      chunks: await DocumentChunk.findAll({
        where: { documentId: doc.id, organizationId },
        attributes: [
          'id',
          'chunkIndex',
          'heading',
          'content',
          'pageStart',
          'pageEnd',
          'embeddingModel',
        ],
        order: [['chunkIndex', 'ASC']],
        transaction,
      }),
    };
  });

  return {
    document: toPublicDocument(document),
    embeddingModel: chunks[0]?.embeddingModel ?? null,
    chunks: chunks.map<PublicChunk>((chunk) => ({
      id: chunk.id,
      index: chunk.chunkIndex,
      heading: chunk.heading,
      content: chunk.content,
      pageStart: chunk.pageStart,
      pageEnd: chunk.pageEnd,
    })),
  };
}

export function getDocumentFile(organizationId: string, id: string) {
  return withTenant(organizationId, async (transaction) => {
    const document = await findOwnDocument(organizationId, id, transaction);
    const file = await DocumentFile.findByPk(document.id, { transaction });

    if (!file) {
      throw new HttpError(404, 'Document file not found', 'DOCUMENT_NOT_FOUND');
    }

    return { document, data: file.data };
  });
}

/** Multer decodes multipart filenames as latin1; recover UTF-8 and strip anything path-like. */
export function cleanFilename(raw: string) {
  const utf8 = Buffer.from(raw, 'latin1').toString('utf8');
  const name = path.basename(utf8.includes('\uFFFD') ? raw : utf8);

  return (
    name
      .replace(/[\p{Cc}\p{Cf}]/gu, '')
      .trim()
      .slice(0, 300) || 'untitled'
  );
}

export function titleFromFilename(filename: string) {
  const base = filename
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return (base.charAt(0).toUpperCase() + base.slice(1)).slice(0, 300) || 'Untitled document';
}

export interface IncomingFile {
  originalname: string;
  buffer: Buffer;
  size: number;
}

export async function uploadDocuments(uploader: User, files: IncomingFile[]) {
  const organizationId = uploader.organizationId;
  const created: Document[] = [];
  const rejected: UploadRejection[] = [];

  for (const file of files) {
    const filename = cleanFilename(file.originalname);
    const fileType = detectFileType(filename, file.buffer);

    if (!fileType) {
      rejected.push({ filename, reason: 'Unsupported file. Upload PDF, DOCX, TXT or Markdown.' });
      continue;
    }

    if (file.size === 0) {
      rejected.push({ filename, reason: 'The file is empty.' });
      continue;
    }

    const checksum = createHash('sha256').update(file.buffer).digest('hex');
    const document = await withTenant(organizationId, async (transaction) => {
      const existing = await Document.findOne({
        where: { organizationId, checksum },
        attributes: ['title'],
        transaction,
      });

      if (existing) {
        rejected.push({ filename, reason: `Already in the library as “${existing.title}”.` });

        return null;
      }

      const doc = await Document.create(
        {
          organizationId,
          uploadedById: uploader.id,
          title: titleFromFilename(filename),
          filename,
          fileType,
          sizeBytes: file.size,
          checksum,
        },
        { transaction },
      );

      await DocumentFile.create({ documentId: doc.id, data: file.buffer }, { transaction });

      return doc;
    });

    if (!document) {
      continue;
    }

    document.uploadedBy = uploader;
    created.push(document);
    ingestionQueue.enqueue(document.id);
  }

  return { documents: created.map(toPublicDocument), rejected };
}

function assertCanManage(actor: User, document: Document) {
  if (actor.role !== 'admin' && document.uploadedById !== actor.id) {
    throw new HttpError(403, 'Only admins or the uploader can change this document', 'FORBIDDEN');
  }
}

export function deleteDocument(actor: User, id: string) {
  return withTenant(actor.organizationId, async (transaction) => {
    const document = await findOwnDocument(actor.organizationId, id, transaction);

    assertCanManage(actor, document);

    if (document.status === 'processing') {
      throw new HttpError(409, 'Wait until processing finishes', 'DOCUMENT_BUSY');
    }

    await document.destroy({ transaction });
  });
}

export async function retryDocument(actor: User, id: string) {
  const document = await withTenant(actor.organizationId, async (transaction) => {
    const doc = await findOwnDocument(actor.organizationId, id, transaction);

    assertCanManage(actor, doc);

    if (doc.status !== 'failed') {
      throw new HttpError(409, 'Only failed documents can be retried', 'DOCUMENT_NOT_FAILED');
    }

    return doc.update({ status: 'queued', error: null }, { transaction });
  });

  ingestionQueue.enqueue(document.id);

  return toPublicDocument(document);
}
