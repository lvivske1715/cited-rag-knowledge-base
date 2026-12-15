import type { Seeder } from '../config/umzug';
import { DEMO_ORGANIZATIONS } from '../constants/demo';
import { Document, EvaluationCase, EvaluationRun, Organization, User } from '../models';
import { runEvaluation } from '../services/quality.service';
import { GOLDEN_QUESTIONS } from './helpers/goldenQuestions';

export const up: Seeder = async () => {
  for (const { slug } of DEMO_ORGANIZATIONS) {
    const organization = await Organization.findOne({ where: { slug } });
    const admin = organization
      ? await User.findOne({ where: { organizationId: organization.id, role: 'admin' } })
      : null;

    if (!organization || !admin) {
      console.warn(`Skipping golden questions for ${slug}: organization or admin missing.`);
      continue;
    }

    if (await EvaluationCase.count({ where: { organizationId: organization.id } })) {
      continue;
    }

    const documents = await Document.findAll({
      where: { organizationId: organization.id, status: 'ready' },
      attributes: ['id', 'filename'],
    });
    const byFilename = new Map(documents.map(({ filename, id }) => [filename, id]));
    const cases = GOLDEN_QUESTIONS[slug]!.filter(({ filename }) => byFilename.has(filename));

    await EvaluationCase.bulkCreate(
      cases.map(({ question, filename, heading }) => ({
        organizationId: organization.id,
        createdById: admin.id,
        question,
        documentId: byFilename.get(filename)!,
        heading,
      })),
    );

    const run = await runEvaluation(admin);

    console.log(
      `${organization.name}: ${cases.length} golden questions, hybrid hit@${run.k} ${Math.round(
        run.metrics.hybrid.hitAtK * 100,
      )}%`,
    );
  }
};

export const down: Seeder = async () => {
  const organizations = await Organization.findAll({
    where: { slug: DEMO_ORGANIZATIONS.map((org) => org.slug) },
    attributes: ['id'],
  });
  const organizationId = organizations.map((org) => org.id);

  await EvaluationRun.destroy({ where: { organizationId } });
  await EvaluationCase.destroy({ where: { organizationId } });
};
