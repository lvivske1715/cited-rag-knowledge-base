import type { Seeder } from '../config/umzug';
import { DEMO_ORGANIZATIONS } from '../constants/demo';
import { ingestionQueue } from '../ingestion/queue';
import { Document, Organization, User } from '../models';
import { uploadDocuments } from '../services/document.service';
import { loadDemoLibrary } from './helpers/demoLibrary';

export const up: Seeder = async () => {
  for (const { slug } of DEMO_ORGANIZATIONS) {
    const organization = await Organization.findOne({ where: { slug } });
    const admin = organization
      ? await User.findOne({ where: { organizationId: organization.id, role: 'admin' } })
      : null;

    if (!organization || !admin) {
      console.warn(`Skipping demo documents for ${slug}: organization or admin missing.`);
      continue;
    }

    const { documents, rejected } = await uploadDocuments(admin, await loadDemoLibrary(slug));

    console.log(
      `${organization.name}: ${documents.length} document(s) queued, ${rejected.length} already present`,
    );
  }

  console.log('Indexing demo documents (the first run downloads the embedding model)…');
  await ingestionQueue.onIdle();

  const failed = await Document.count({ where: { status: 'failed' } });

  console.log(failed ? `⚠️  ${failed} document(s) failed to index` : 'Demo library ready');
};

export const down: Seeder = async () => {
  const organizations = await Organization.findAll({
    where: { slug: DEMO_ORGANIZATIONS.map((org) => org.slug) },
    attributes: ['id'],
  });

  await Document.destroy({ where: { organizationId: organizations.map((org) => org.id) } });
};
