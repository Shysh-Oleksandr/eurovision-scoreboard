// Read-only: every `errors` document created since a date, into a JSON file.
// Usage: node dump.mjs <since ISO date> <out.json>
import fs from 'fs';

import { backendEnv, backendRequire } from './lib.mjs';

const [since, out] = process.argv.slice(2);

if (!since || !out) {
  console.error('Usage: node dump.mjs <since ISO date> <out.json>');
  process.exit(1);
}

const { MongoClient } = backendRequire('mongodb');
const client = new MongoClient(backendEnv('MONGODB_URI'), {
  readPreference: 'secondaryPreferred',
});

await client.connect();
try {
  const errors = client.db('test').collection('errors');
  const docs = await errors
    .find({ createdAt: { $gte: new Date(since) } })
    .sort({ createdAt: 1 })
    .toArray();

  fs.writeFileSync(out, JSON.stringify(docs));
  console.log(
    `${
      docs.length
    } reports since ${since} → ${out} (collection: ${await errors.estimatedDocumentCount()})`,
  );
} finally {
  await client.close();
}
