import { describe, expect, it } from 'vitest';
import { questions } from './questions';
import { findAnswer, validateQuestions } from '../game/engine';
import { entities, matchesPredicate, promptDefinitions } from './knowledge';

describe('question database integrity', () => {
  it('has no schema, score, ID, or alias conflicts', () => expect(validateQuestions(questions)).toEqual([]));
  it('has substantial answer coverage', () => {
    const records = questions.reduce((n, q) => n + q.answers.length, 0);
    expect(entities.length).toBeGreaterThanOrEqual(12_000);
    expect(records).toBeGreaterThanOrEqual(12_000);
    expect(new Set(questions.map(q => q.category)).size).toBeGreaterThanOrEqual(10);
  });
  it('adds all 150 creative questions without changing the original 133', () => {
    expect(questions).toHaveLength(283);
    expect(questions.slice(133).map(question => question.id)).toEqual(Array.from({ length: 150 }, (_, index) => `creative-${index + 134}`));
    expect(questions.slice(133).every(question => question.answers.length >= 30)).toBe(true);
    expect(questions.find(question => question.id === 'creative-134')?.prompt).toBe('Name something humans have launched beyond Earth’s atmosphere.');
    expect(questions.find(question => question.id === 'creative-283')?.prompt).toBe('Name an isiZulu word used in South African English.');
  });
  it('awards more points to rarer creative answers', () => {
    const question = questions.find(item => item.id === 'creative-224')!;
    expect(question.answers[0]).toMatchObject({ canonical: 'Yogurt', tier: 'Pebble', points: 10 });
    expect(question.answers.at(-1)).toMatchObject({ canonical: 'Pulque', tier: 'Stardust', points: 100 });
    for (let index = 1; index < question.answers.length; index++) expect(question.answers[index].points).toBeGreaterThanOrEqual(question.answers[index - 1].points);
  });
  it('accepts torch as lighthouse equipment', () => {
    const lighthouse = questions.find(question => question.id === 'creative-266')!;
    expect(lighthouse.answers.find(answer => answer.canonical === 'Flashlight')?.aliases).toEqual(expect.arrayContaining(['Torch', 'Electric torch']));
    expect(findAnswer(lighthouse, 'torch')?.canonical).toBe('Flashlight');
  });
  it('keeps broad international and South African coverage', () => {
    expect(questions.filter(q => q.category === 'South Africa').length).toBeGreaterThanOrEqual(8);
    expect(questions.find(q => q.id === 'geo-01')!.answers).toHaveLength(54);
    expect(questions.find(q => q.id === 'geo-02')!.answers).toHaveLength(12);
    expect(questions.find(q => q.id === 'science-03')!.answers).toHaveLength(118);
    expect(questions.find(q => q.id === 'sa-02')!.answers.length).toBeGreaterThan(10_000);
    expect(questions.find(q => q.id === 'nature-01')!.answers.some(a => a.canonical === 'Fish')).toBe(true);
    expect(questions.find(q => q.id === 'sa-02')!.answers.some(a => a.canonical === 'Soweto')).toBe(true);
    expect(questions.find(q => q.id === 'geo-08')!.answers.some(a => a.canonical === 'Bulgaria')).toBe(true);
    expect(questions.find(q => q.id === 'words-04')!.answers.some(a => a.canonical === 'South African Sign Language')).toBe(true);
  });
  it('keeps finite factual sets exact instead of padding them with wrong answers', () => {
    expect(questions.find(q => q.id === 'science-01')!.answers).toHaveLength(8);
    expect(questions.find(q => q.id === 'games-02')!.answers).toHaveLength(6);
    expect(questions.find(q => q.id === 'sa-01')!.answers).toHaveLength(9);
    expect(questions.find(q => q.id === 'sport-02')!.answers).toHaveLength(4);
    expect(questions.find(q => q.id === 'words-04')!.answers).toHaveLength(12);
    expect(questions.find(q => q.id === 'science-dwarf-planets')!.answers).toHaveLength(5);
    expect(questions.find(q => q.id === 'science-constellations')!.answers).toHaveLength(88);
  });
  it('keeps the landlocked sovereign-country fixture complete', () => {
    const answers = questions.find(q => q.id === 'geo-07')!.answers.map(answer => answer.canonical);
    expect(answers).toHaveLength(44);
    expect(answers).toEqual(expect.arrayContaining(['Lesotho', 'Botswana', 'Niger', 'Uzbekistan', 'Switzerland']));
    expect(answers).not.toEqual(expect.arrayContaining(['South Africa', 'Japan']));
  });
  it('supports official-language and province aliases', () => {
    const languages = questions.find(q => q.id === 'words-04')!;
    const provinces = questions.find(q => q.id === 'sa-01')!;
    expect(languages.answers.find(answer => answer.canonical === 'South African Sign Language')?.aliases).toContain('SASL');
    expect(provinces.answers.find(answer => answer.canonical === 'KwaZulu-Natal')?.aliases).toContain('KZN');
  });
  it('keeps same-name places as separate stable entities', () => {
    for (const name of ['London', 'Berlin', 'Amsterdam']) {
      const matches = entities.filter(entity => entity.name === name);
      expect(matches.some(entity => entity.types.includes('capital') && !entity.types.includes('populated-place'))).toBe(true);
      expect(matches.some(entity => entity.types.includes('populated-place') && entity.props.country === 'South Africa' && !entity.types.includes('capital'))).toBe(true);
    }
  });
  it('selects shared entities through typed predicates', () => {
    const africa = promptDefinitions.find(prompt => prompt.id === 'geo-01')!;
    const startsWithB = promptDefinitions.find(prompt => prompt.id === 'geo-03')!;
    const elements = promptDefinitions.find(prompt => prompt.id === 'science-03')!;
    const synthetic = { id: 'test:country', name: 'Borealia', aliases: [], types: ['country'], props: { sovereign: true, continents: ['Africa'] }, sourceIds: ['test'] };
    expect(matchesPredicate(synthetic, africa.where)).toBe(true);
    expect(matchesPredicate(synthetic, startsWithB.where)).toBe(true);
    expect(matchesPredicate(synthetic, elements.where)).toBe(false);
  });
});
