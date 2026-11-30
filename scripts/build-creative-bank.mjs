import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { creativeQuestionBank } from './lib/creative-bank-source.mjs';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'data/generated/creative-bank.json');
await mkdir(resolve(root, 'data/generated'), { recursive: true });
await writeFile(output, JSON.stringify(creativeQuestionBank, null, 2) + '\n');
console.log(JSON.stringify({ questions: creativeQuestionBank.length, answers: creativeQuestionBank.reduce((sum, question) => sum + question.answers.length, 0), output }, null, 2));
