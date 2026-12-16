import { DEFAULT_LOCAL_EMBEDDING_MODEL } from '../constants/documents';
import { createLocalEmbedder } from '../ingestion/embeddings/local';

// Runs without the app's env (no database needed), so Docker builds can bake the model in.
const modelId = process.env.LOCAL_EMBEDDING_MODEL || DEFAULT_LOCAL_EMBEDDING_MODEL;
const cacheDir = process.env.MODEL_CACHE_DIR || '.cache/models';

createLocalEmbedder(modelId, cacheDir)
  .embed(['warm-up'], 'passage')
  .then(() => console.log(`${modelId} is cached in ${cacheDir}`))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
