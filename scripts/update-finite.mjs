import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { coreFiniteSpecs } from './lib/finite-fixtures.mjs';
import { matchesPredicate } from './lib/data-utils.mjs';

const root = resolve(import.meta.dirname, '..');
const load = async path => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const entities = await load('data/curated/entities.json');
const prompts = [...await load('data/curated/prompts.json'), ...await load('data/generated/questions.json')];
const hash = ids => createHash('sha256').update([...ids].sort().join('\n')).digest('hex');
const registry = {
  version: 'finite-v1', updatedAt: new Date().toISOString(),
  sets: prompts.filter(prompt => prompt.coverage === 'finite-set').map(prompt => {
    const members = entities.filter(entity => matchesPredicate(entity, prompt.where));
    const reviewed = coreFiniteSpecs.find(spec => spec.questionId === prompt.id);
    return {
      id: reviewed?.id ?? prompt.finiteSetId ?? prompt.id,
      questionId: prompt.id,
      definition: prompt.text,
      expectedCount: reviewed?.expectedCount ?? members.length,
      canonicalEntityIds: members.map(entity => entity.id).sort(),
      authority: reviewed?.authority ?? (prompt.sourceIds ?? ['versioned Saffilion source snapshot']).join(', '),
      snapshotDate: reviewed?.snapshotDate ?? '2026-11-28',
      sourceVersion: prompt.generationVersion ?? 'saffilion-data-v4',
      setHash: hash(members.map(entity => entity.id)),
      dynamic: reviewed?.dynamic ?? false,
      mustAccept: reviewed?.mustAccept ?? members.slice(0, Math.min(3, members.length)).map(entity => entity.name),
      mustReject: reviewed?.mustReject ?? [],
    };
  }),
};
await mkdir(resolve(root, 'data/finite'), { recursive: true });
await writeFile(resolve(root, 'data/finite/registry.json'), JSON.stringify(registry, null, 2) + '\n');
console.log(`Updated ${registry.sets.length} finite snapshots. Review and commit the registry deliberately.`);
