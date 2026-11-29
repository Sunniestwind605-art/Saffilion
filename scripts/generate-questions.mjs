import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { matchesPredicate, normalize, quantile } from './lib/data-utils.mjs';

const root = resolve(import.meta.dirname, '..');
const load = async path => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const entities = await load('data/curated/entities.json');
const existingPrompts = await load('data/curated/prompts.json');
const difficultyOverrides = await load('data/overrides/difficulty.json');
const places = entities.filter(entity => entity.types.includes('populated-place') && entity.props.country === 'South Africa');
const provinces = [...new Set(places.map(entity => entity.props.province).filter(value => value && value !== '00'))].sort();
const continents = [...new Set(entities.filter(entity => entity.types.includes('country')).flatMap(entity => entity.props.continents ?? []))].sort();
const title = value => String(value).replace(/\b\w/g, letter => letter.toUpperCase());
const slug = value => normalize(String(value)).replace(/\s+/g, '-');
const all = (...items) => ({ all: items });
const type = value => ({ op: 'type', value });
const eq = (property, value) => ({ op: 'eq', property, value });
const includes = (property, value) => ({ op: 'includes', property, value });

const templates = [
  {
    id: 'sa-place-province', category: 'South Africa', mode: 'standard', questionType: 'broad-standard', semanticFamily: 'geography-place', minimumAnswers: 100,
    combinations: provinces.map(province => ({ province })),
    text: ({ province }) => 'Name a city, town, or populated place in ' + province + '.',
    predicate: ({ province }) => all(type('populated-place'), eq('country', 'South Africa'), eq('province', province)),
    conditions: 2,
  },
  {
    id: 'country-continent', category: 'Geography', mode: 'specialist', questionType: 'finite-specialist', semanticFamily: 'geography-country', minimumAnswers: 10,
    combinations: continents.map(continent => ({ continent })),
    text: ({ continent }) => 'Name a sovereign country in ' + continent + '.',
    predicate: ({ continent }) => all(type('country'), eq('sovereign', true), includes('continents', continent)),
    conditions: 2,
  },
  {
    id: 'capital-continent', category: 'Geography', mode: 'specialist', questionType: 'finite-specialist', semanticFamily: 'geography-capital', minimumAnswers: 8,
    combinations: continents.map(continent => ({ continent })),
    text: ({ continent }) => 'Name a national capital in ' + continent + '.',
    predicate: ({ continent }) => all(type('capital'), includes('continents', continent)),
    conditions: 2,
  },
  {
    id: 'element-atomic-range', category: 'Science & Space', mode: 'specialist', questionType: 'finite-specialist', semanticFamily: 'science-chemistry', minimumAnswers: 20,
    combinations: [{ start: 1, end: 30 }, { start: 31, end: 60 }, { start: 61, end: 90 }, { start: 91, end: 118 }],
    text: ({ start, end }) => 'Name a chemical element with atomic number from ' + start + ' to ' + end + '.',
    predicate: ({ start, end }) => all(type('chemical-element'), { op: 'gte', property: 'atomicNumber', value: start }, { op: 'lte', property: 'atomicNumber', value: end }),
    conditions: 2,
  },
  {
    id: 'wordplay-place-initial', category: 'Wordplay Dig', mode: 'wordplay', questionType: 'wordplay', semanticFamily: 'wordplay', minimumAnswers: 100,
    combinations: ['a', 'm', 's'].map(letter => ({ letter })),
    text: ({ letter }) => 'Name a South African place beginning with ' + letter.toUpperCase() + '.',
    predicate: ({ letter }) => all(type('populated-place'), eq('country', 'South Africa'), eq('initial', letter)), conditions: 2,
  },
  {
    id: 'wordplay-place-contains', category: 'Wordplay Dig', mode: 'wordplay', questionType: 'wordplay', semanticFamily: 'wordplay', minimumAnswers: 100,
    combinations: ['q', 'x'].map(letter => ({ letter })),
    text: ({ letter }) => 'Name a South African place containing the letter ' + letter.toUpperCase() + '.',
    predicate: ({ letter }) => all(type('populated-place'), eq('country', 'South Africa'), includes('letters', letter)), conditions: 2,
  },
  {
    id: 'wordplay-place-length', category: 'Wordplay Dig', mode: 'wordplay', questionType: 'wordplay', semanticFamily: 'wordplay', minimumAnswers: 100,
    combinations: [{ length: 7 }], text: ({ length }) => 'Name a South African place with exactly ' + length + ' letters.',
    predicate: ({ length }) => all(type('populated-place'), eq('country', 'South Africa'), eq('nameLength', length)), conditions: 2,
  },
  {
    id: 'wordplay-place-words', category: 'Wordplay Dig', mode: 'wordplay', questionType: 'wordplay', semanticFamily: 'wordplay', minimumAnswers: 100,
    combinations: [{ words: 2 }], text: ({ words }) => 'Name a South African place whose name has ' + words + ' words.',
    predicate: ({ words }) => all(type('populated-place'), eq('country', 'South Africa'), eq('wordCount', words)), conditions: 2,
  },
];

const tierFor = entity => {
  const population = entity.familiaritySignals?.population ?? entity.familiaritySignals?.countryPopulation ?? 0;
  if (population >= 500000) return 'Pebble';
  if (population >= 100000) return 'Copper';
  if (population >= 25000) return 'Quartz';
  if (population >= 5000) return 'Sapphire';
  if (population >= 500) return 'Amethyst';
  return 'Stardust';
};
const jaccard = (left, right) => {
  let intersection = 0;
  const smaller = left.size < right.size ? left : right;
  const larger = smaller === left ? right : left;
  for (const value of smaller) if (larger.has(value)) intersection++;
  return intersection / (left.size + right.size - intersection || 1);
};
const overlap = (left, right) => {
  let intersection = 0;
  const smaller = left.size < right.size ? left : right;
  const larger = smaller === left ? right : left;
  for (const value of smaller) if (larger.has(value)) intersection++;
  return intersection / (smaller.size || 1);
};
const difficultyFor = (template, count, members) => {
  if (template.mode === 'specialist') return count < 15 ? ['challenging', 'Small finite set requiring specialist recall.'] : ['medium', 'Finite factual set with several accessible answers.'];
  if (template.mode === 'wordplay') return ['medium', 'Optional spelling challenge kept outside normal General play.'];
  const familiar = members.filter(entity => ['Pebble', 'Copper', 'Quartz'].includes(tierFor(entity))).length / count;
  if (template.conditions <= 2 && count >= 1000) return ['easy', 'Large answer pool with one main condition.'];
  if (template.conditions >= 3 && (count < 250 || familiar < 0.08)) return ['challenging', 'Multiple conditions and a mostly unfamiliar answer pool.'];
  return ['medium', 'Verified answer pool with multiple viable approaches.'];
};

const candidates = [];
for (const template of templates) for (const parameters of template.combinations) {
  const predicate = template.predicate(parameters);
  const members = entities.filter(entity => matchesPredicate(entity, predicate));
  candidates.push({ template, parameters, predicate, text: template.text(parameters), members });
}

const existingSets = existingPrompts.map(prompt => ({ id: prompt.id, set: new Set(entities.filter(entity => matchesPredicate(entity, prompt.where)).map(entity => entity.id)) }));
const accepted = [];
const acceptedSets = [];
const rejected = [];
const texts = new Set(existingPrompts.map(prompt => normalize(prompt.text)));
for (const candidate of candidates) {
  const { template, parameters, predicate, text, members } = candidate;
  const set = new Set(members.map(entity => entity.id));
  let reason = '';
  if (members.length < template.minimumAnswers) reason = 'too-few-answers';
  else if (texts.has(normalize(text))) reason = 'duplicate-text';
  else {
    const tiers = new Set(members.map(tierFor));
    if (template.mode === 'standard' && tiers.size < 3) reason = 'insufficient-rarity-diversity';
  }
  if (!reason) {
    const comparisons = [...existingSets, ...acceptedSets];
    const duplicate = comparisons.find(item => jaccard(set, item.set) >= 0.94 || (overlap(set, item.set) >= 0.995 && Math.abs(set.size - item.set.size) <= 2));
    if (duplicate) reason = 'overlapping-answer-set:' + duplicate.id;
  }
  if (reason) {
    rejected.push({ templateId: template.id, parameters, text, answerCount: members.length, reason });
    continue;
  }
  const parameterKey = Object.entries(parameters).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => key + '-' + slug(value)).join('--');
  const id = 'gen:v1:' + template.id + ':' + parameterKey;
  const [automaticDifficulty, automaticReason] = difficultyFor(template, members.length, members);
  const manual = difficultyOverrides[id];
  const difficulty = manual?.difficulty ?? automaticDifficulty;
  const difficultyReason = manual?.reason ?? automaticReason;
  const answerSetHash = createHash('sha256').update([...set].sort().join('\n')).digest('hex').slice(0, 16);
  accepted.push({
    id, text, category: template.category, difficulty, mode: template.mode, coverage: template.mode === 'standard' ? 'broad' : template.mode === 'wordplay' ? 'curated' : 'finite-set',
    target: template.mode === 'standard' ? 100 : null, where: predicate, templateId: template.id, parameters,
    semanticFamily: template.semanticFamily, questionType: template.questionType, orthographic: template.mode === 'wordplay',
    southAfricaSpecific: template.id.startsWith('sa-') || template.id.startsWith('wordplay-'), populatedPlaceQuestion: template.id.startsWith('sa-place-') || template.id.startsWith('wordplay-place-'), playabilityScore: template.mode === 'wordplay' ? 0.72 : 0.9,
    difficultyReason, sourceIds: ['geonames:ZA', 'wikidata:country-snapshot', 'pubchem:periodic-table'].filter(source =>
      template.id.startsWith('sa-') ? source === 'geonames:ZA' : template.id.startsWith('element-') ? source.startsWith('pubchem') : source.startsWith('wikidata')),
    generationVersion: '3.0.0', answerCount: members.length, answerSetHash,
  });
  acceptedSets.push({ id, set });
  texts.add(normalize(text));
}

const playable = [...existingPrompts, ...accepted];
const answerCounts = playable.map(prompt => entities.filter(entity => matchesPredicate(entity, prompt.where)).length).sort((a, b) => a - b);
const reportValue = (prompt, key) => key === 'difficulty' && prompt[key] === 'hard' ? 'challenging' : prompt[key];
const distribution = key => Object.fromEntries([...new Set(playable.map(prompt => reportValue(prompt, key)))].sort().map(value => [value, playable.filter(prompt => reportValue(prompt, key) === value).length]));
const standardAt100 = accepted.filter(prompt => prompt.mode === 'standard' && prompt.answerCount >= 100).length + existingPrompts.filter(prompt => prompt.mode === 'standard' && entities.filter(entity => matchesPredicate(entity, prompt.where)).length >= 100).length;
const report = {
  generationVersion: '3.0.0', generatedAt: new Date().toISOString(), templates: templates.length,
  candidates: candidates.length, accepted: accepted.length, rejected: rejected.length, playableQuestions: playable.length,
  standardQuestions: playable.filter(prompt => prompt.mode === 'standard').length,
  specialistQuestions: playable.filter(prompt => prompt.mode === 'specialist').length,
  wordplayQuestions: playable.filter(prompt => prompt.mode === 'wordplay').length,
  standardQuestionsAtLeast100: standardAt100,
  categoryDistribution: distribution('category'), difficultyDistribution: distribution('difficulty'),
  minimumAnswers: answerCounts[0], medianAnswers: quantile(answerCounts, 0.5),
  averageAnswers: Number((answerCounts.reduce((sum, count) => sum + count, 0) / answerCounts.length).toFixed(2)),
  maximumAnswers: answerCounts.at(-1), canonicalMemberships: answerCounts.reduce((sum, count) => sum + count, 0),
  rejectionReasons: rejected.reduce((totals, item) => ({ ...totals, [item.reason.split(':')[0]]: (totals[item.reason.split(':')[0]] ?? 0) + 1 }), {}),
  manualDifficultyOverridesApplied: accepted.filter(prompt => difficultyOverrides[prompt.id]).length,
  rejectedCandidates: rejected,
};

if (playable.length < 100) throw new Error('Playable question target missed: ' + playable.length);
await mkdir(resolve(root, 'data/generated'), { recursive: true });
await mkdir(resolve(root, 'data/reports'), { recursive: true });
await mkdir(resolve(root, 'public/data/v3'), { recursive: true });
await writeFile(resolve(root, 'data/generated/questions.json'), JSON.stringify(accepted, null, 2) + '\n');
await writeFile(resolve(root, 'data/reports/question-generation.json'), JSON.stringify(report, null, 2) + '\n');
await writeFile(resolve(root, 'public/data/v3/questions.json'), JSON.stringify(accepted));
await writeFile(resolve(root, 'public/data/v3/generation-report.json'), JSON.stringify(report));
console.log(JSON.stringify({ templates: report.templates, candidates: report.candidates, accepted: report.accepted, rejected: report.rejected, playable: report.playableQuestions, standardAt100 }, null, 2));
