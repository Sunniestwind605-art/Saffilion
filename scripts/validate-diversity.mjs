import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { matchesPredicate } from './lib/data-utils.mjs';

const root = resolve(import.meta.dirname, '..');
const load = async path => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const entities = await load('data/curated/entities.json');
const prompts = [...await load('data/curated/prompts.json'), ...await load('data/generated/questions.json')];
const general = prompts.filter(prompt => prompt.mode !== 'wordplay');
const wordplay = prompts.filter(prompt => prompt.mode === 'wordplay');
const sets = new Map(prompts.map(prompt => [prompt.id, new Set(entities.filter(entity => matchesPredicate(entity, prompt.where)).map(entity => entity.id))]));
const distribution = (items, key) => Object.fromEntries([...new Set(items.map(item => item[key] ?? 'unclassified'))].sort().map(value => [value, items.filter(item => (item[key] ?? 'unclassified') === value).length]));
const intersection = (a, b) => { let count = 0; const small = a.size < b.size ? a : b, large = small === a ? b : a; for (const id of small) if (large.has(id)) count++; return count; };
const nearDuplicates = [];
let overlapTotal = 0, pairs = 0;
for (let left = 0; left < general.length; left++) for (let right = left + 1; right < general.length; right++) {
  const a = sets.get(general[left].id), b = sets.get(general[right].id), common = intersection(a, b);
  const jaccard = common / Math.max(1, a.size + b.size - common), containment = common / Math.max(1, Math.min(a.size, b.size));
  overlapTotal += jaccard; pairs++;
  const sizeRatio = Math.min(a.size, b.size) / Math.max(1, Math.max(a.size, b.size));
  if (jaccard >= 0.78 || (containment >= 0.94 && sizeRatio >= 0.65)) nearDuplicates.push({ left: general[left].id, right: general[right].id, jaccard: Number(jaccard.toFixed(3)), containment: Number(containment.toFixed(3)) });
}
const seedRandom = seed => () => { let value = seed += 0x6D2B79F5; value = Math.imul(value ^ value >>> 15, value | 1); value ^= value + Math.imul(value ^ value >>> 7, value | 61); return ((value ^ value >>> 14) >>> 0) / 4294967296; };
const select = seed => {
  const random = seedRandom(seed), candidates = [...general].sort(() => random() - 0.5), chosen = [];
  const desired = ['easy', 'easy', 'medium', 'medium', 'medium', 'challenging', 'challenging'];
  for (const difficulty of desired) {
    const valid = candidates.filter(q => !chosen.includes(q) && chosen.filter(x => x.category === q.category).length < 2 && !chosen.some(x => (x.templateId ?? x.id) === (q.templateId ?? q.id)) && !chosen.some(x => x.semanticFamily === q.semanticFamily) && chosen.filter(x => x.southAfricaSpecific).length + Number(q.southAfricaSpecific) <= 2 && chosen.filter(x => x.populatedPlaceQuestion).length + Number(q.populatedPlaceQuestion) <= 1);
    const pool = valid.filter(q => (q.difficulty === 'hard' ? 'challenging' : q.difficulty) === difficulty);
    const picked = (pool.length ? pool : valid)[0]; if (picked) chosen.push(picked);
  }
  return chosen;
};
const playtests = Array.from({ length: 20 }, (_, index) => {
  const questions = select(index + 1);
  return { seed: index + 1, categories: [...new Set(questions.map(q => q.category))], semanticFamilies: questions.map(q => q.semanticFamily), repeatedTemplateFamilies: questions.length - new Set(questions.map(q => q.templateId ?? q.id)).size, answerCounts: questions.map(q => sets.get(q.id).size), difficultyDistribution: distribution(questions.map(q => ({ difficulty: q.difficulty === 'hard' ? 'challenging' : q.difficulty })), 'difficulty'), questions: questions.map(q => ({ id: q.id, prompt: q.text, category: q.category })) };
});
const templateDistribution = distribution(general.map(prompt => ({ ...prompt, templateKey: prompt.templateId ?? prompt.id })), 'templateKey');
const semanticDistribution = distribution(general, 'semanticFamily');
const largestTemplate = Object.entries(templateDistribution).sort((a, b) => b[1] - a[1])[0];
const largestSemantic = Object.entries(semanticDistribution).sort((a, b) => b[1] - a[1])[0];
const orthographicGeneral = general.filter(prompt => prompt.orthographic).length;
const report = {
  generatedAt: new Date().toISOString(), totalPlayableQuestions: prompts.length, standardQuestions: prompts.filter(p => p.mode === 'standard').length,
  specialistQuestions: prompts.filter(p => p.mode === 'specialist').length, wordplayQuestions: wordplay.length,
  categoryDistribution: distribution(prompts, 'category'), semanticFamilyDistribution: semanticDistribution, templateDistribution,
  southAfricaSpecificPercentage: Number((100 * general.filter(p => p.southAfricaSpecific).length / general.length).toFixed(2)),
  orthographicGeneralPercentage: Number((100 * orthographicGeneral / general.length).toFixed(2)),
  largestTemplate: { id: largestTemplate[0], count: largestTemplate[1], percentage: Number((100 * largestTemplate[1] / general.length).toFixed(2)) },
  largestSemanticFamily: { id: largestSemantic[0], count: largestSemantic[1], percentage: Number((100 * largestSemantic[1] / general.length).toFixed(2)) },
  nearDuplicateClusters: nearDuplicates, averageAnswerSetOverlap: Number((overlapTotal / Math.max(1, pairs)).toFixed(4)), playtests,
};
const errors = [];
if (report.orthographicGeneralPercentage > 5) errors.push('Orthographic General questions exceed 5%.');
if (report.largestTemplate.percentage > 10) errors.push('A template exceeds the 10% hard ceiling.');
if (report.largestSemanticFamily.percentage > 12) errors.push('A semantic family exceeds the documented 12% tolerance.');
if (report.southAfricaSpecificPercentage > 20) errors.push('South Africa-specific questions exceed 20% of General.');
if (nearDuplicates.length > 8) errors.push('Too many near-duplicate answer sets survived: ' + nearDuplicates.length);
for (const run of playtests) {
  if (run.questions.length !== 7) errors.push(`Seed ${run.seed} produced ${run.questions.length} questions.`);
  if (run.categories.length < 5) errors.push(`Seed ${run.seed} used only ${run.categories.length} categories.`);
  if (run.repeatedTemplateFamilies) errors.push(`Seed ${run.seed} repeated a template family.`);
}
report.errors = errors;
await mkdir(resolve(root, 'data/reports'), { recursive: true });
await writeFile(resolve(root, 'data/reports/question-diversity.json'), JSON.stringify(report, null, 2) + '\n');
await writeFile(resolve(root, 'data/reports/playtest-expeditions.json'), JSON.stringify(playtests, null, 2) + '\n');
console.log(JSON.stringify({ total: report.totalPlayableQuestions, standard: report.standardQuestions, specialist: report.specialistQuestions, wordplay: report.wordplayQuestions, orthographicGeneralPercentage: report.orthographicGeneralPercentage, southAfricaSpecificPercentage: report.southAfricaSpecificPercentage, largestTemplate: report.largestTemplate, largestSemanticFamily: report.largestSemanticFamily, nearDuplicates: nearDuplicates.length, playtests: playtests.length, errors }, null, 2));
if (errors.length) process.exitCode = 1;
