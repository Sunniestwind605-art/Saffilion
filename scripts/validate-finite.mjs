import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { coreFiniteSpecs } from './lib/finite-fixtures.mjs';
import { matchesPredicate, normalize } from './lib/data-utils.mjs';

const root = resolve(import.meta.dirname, '..');
const load = async path => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const entities = await load('data/curated/entities.json');
const prompts = [...await load('data/curated/prompts.json'), ...await load('data/generated/questions.json')];
const registry = await load('data/finite/registry.json');
const hash = ids => createHash('sha256').update([...ids].sort().join('\n')).digest('hex');
let failures = 0;
console.log('FINITE SETS\n');
for (const spec of registry.sets) {
  const prompt = prompts.find(item => item.id === spec.questionId);
  if (!prompt) { console.error(`FAIL ${spec.id}\nMissing question ${spec.questionId}\n`); failures++; continue; }
  const actual = entities.filter(entity => matchesPredicate(entity, prompt.where));
  const expectedIds = new Set(spec.canonicalEntityIds), actualIds = new Set(actual.map(entity => entity.id));
  const missing = spec.canonicalEntityIds.filter(id => !actualIds.has(id));
  const unexpected = actual.filter(entity => !expectedIds.has(entity.id));
  const actualNames = new Map(actual.flatMap(entity => [entity.name, ...entity.aliases].map(name => [normalize(name), entity])));
  const missingAccept = (spec.mustAccept ?? []).filter(name => !actualNames.has(normalize(name)));
  const falseAccept = (spec.mustReject ?? []).filter(name => actualNames.has(normalize(name)));
  const reviewed = coreFiniteSpecs.find(item => item.questionId === spec.questionId);
  const canonicalMissing = (reviewed?.canonicalNames ?? []).filter(name => !actualNames.has(normalize(name)));
  const bad = actual.length !== spec.expectedCount || missing.length || unexpected.length || hash([...actualIds]) !== spec.setHash || missingAccept.length || falseAccept.length || canonicalMissing.length;
  console.log(`${bad ? 'FAIL' : 'PASS'} ${spec.id}\n${actual.length} / ${spec.expectedCount}`);
  if (missing.length) console.log('\nMissing IDs:\n' + missing.map(id => '- ' + id).join('\n'));
  if (unexpected.length) console.log('\nUnexpected:\n' + unexpected.map(entity => '- ' + entity.name + ' (' + entity.id + ')').join('\n'));
  if (canonicalMissing.length) console.log('\nMissing canonical members:\n' + canonicalMissing.map(name => '- ' + name).join('\n'));
  if (missingAccept.length) console.log('\nMust-accept failures:\n' + missingAccept.map(name => '- ' + name).join('\n'));
  if (falseAccept.length) console.log('\nMust-reject failures:\n' + falseAccept.map(name => '- ' + name).join('\n'));
  console.log('');
  if (bad) failures++;
}
if (failures) { console.error(`${failures} finite set(s) failed.`); process.exitCode = 1; }
else console.log(`All ${registry.sets.length} finite sets match their reviewed snapshots.`);
