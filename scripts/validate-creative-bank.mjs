import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { creativeQuestionBank } from './lib/creative-bank-source.mjs';
import { normalize } from './lib/data-utils.mjs';

const root = resolve(import.meta.dirname, '..');
const load = async path => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const original = [...await load('data/curated/prompts.json'), ...await load('data/generated/questions.json')];
const originalSnapshot = original.map((question, index) => ({ position: index + 1, id: question.id, text: question.text }));
const originalHash = createHash('sha256').update(JSON.stringify(originalSnapshot)).digest('hex');
const expectedOriginalHash = 'f23903a958fb56e8ac8c09b8efeb867d032d69df1b508cca831ffecf5f69d718';
const errors = [];
if (original.length !== 133) errors.push(`Original bank must contain exactly 133 questions; found ${original.length}.`);
if (originalHash !== expectedOriginalHash) errors.push('The original 133 question IDs, order, or wording changed.');
if (creativeQuestionBank.length !== 150) errors.push(`Creative expansion must contain 150 questions; found ${creativeQuestionBank.length}.`);
const ids = new Set(original.map(question => question.id));
const texts = new Set(original.map(question => normalize(question.text)));
let answerRecords = 0;
for (let index = 0; index < creativeQuestionBank.length; index++) {
  const question = creativeQuestionBank[index];
  const expectedNumber = 134 + index;
  if (question.number !== expectedNumber || question.id !== `creative-${expectedNumber}`) errors.push(`Question position ${index + 1} must be creative-${expectedNumber}.`);
  if (ids.has(question.id)) errors.push(`Duplicate question ID: ${question.id}`);
  ids.add(question.id);
  const text = normalize(question.text);
  if (texts.has(text)) errors.push(`Duplicate question text: ${question.text}`);
  texts.add(text);
  if (!/^name\b/i.test(question.text)) errors.push(`${question.id} does not begin with Name.`);
  if (!question.sourceIds?.length) errors.push(`${question.id} has no sources.`);
  if (question.answers.length < 30) errors.push(`${question.id} has only ${question.answers.length} answers.`);
  const answerNames = new Set();
  for (const answer of question.answers) {
    const allNames = [answer.name, ...(answer.aliases ?? [])].map(normalize);
    if (!answer.name.trim()) errors.push(`${question.id} has a blank canonical answer.`);
    for (const name of allNames) {
      if (answerNames.has(name)) errors.push(`${question.id} repeats an answer or alias: ${name}`);
      answerNames.add(name);
    }
  }
  answerRecords += question.answers.length;
}
const generated = await load('data/generated/creative-bank.json');
if (JSON.stringify(generated) !== JSON.stringify(creativeQuestionBank)) errors.push('Generated creative bank is stale. Run npm run data:build-creative.');
const report = {
  generatedAt: new Date().toISOString(),
  originalQuestionsPreserved: original.length,
  originalQuestionHash: originalHash,
  addedQuestions: creativeQuestionBank.length,
  totalQuestions: original.length + creativeQuestionBank.length,
  canonicalAnswerRecords: answerRecords,
  minimumAnswers: Math.min(...creativeQuestionBank.map(question => question.answers.length)),
  maximumAnswers: Math.max(...creativeQuestionBank.map(question => question.answers.length)),
  categoryDistribution: Object.fromEntries([...new Set(creativeQuestionBank.map(question => question.category))].map(category => [category, creativeQuestionBank.filter(question => question.category === category).length])),
  errors,
};
await mkdir(resolve(root, 'data/reports'), { recursive: true });
await writeFile(resolve(root, 'data/reports/creative-bank-validation.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
if (errors.length) process.exitCode = 1;
