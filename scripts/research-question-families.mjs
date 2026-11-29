import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { matchesPredicate } from './lib/data-utils.mjs';

const root = resolve(import.meta.dirname, '..');
const load = async path => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const entities = await load('data/curated/entities.json');
const prompts = await load('data/curated/prompts.json');
const rarity = await load('data/overrides/rarity.json');
const candidates = [
  ['geo-09', 'Geography', 'geography-water', 'GeoNames/Wikidata semantic classes'],
  ['geo-10', 'Geography', 'geography-landform', 'GeoNames/Wikidata desert classification'],
  ['nature-02', 'Animals & Nature', 'science-taxonomy', 'Catalogue of Life/GBIF taxonomy'],
  ['nature-03', 'Animals & Nature', 'science-taxonomy', 'Catalogue of Life mammal taxonomy'],
  ['nature-04', 'Animals & Nature', 'science-taxonomy', 'Catalogue of Life Felidae taxonomy'],
  ['nature-06', 'Animals & Nature', 'ecology-role', 'GBIF species data plus reviewed ecology sources'],
  ['nature-07', 'Animals & Nature', 'animal-trait', 'GBIF/Wikidata morphological classification'],
  ['nature-08', 'Animals & Nature', 'animal-behaviour', 'Wikidata nocturnality statements'],
  ['nature-09', 'Animals & Nature', 'science-taxonomy', 'Catalogue of Life Ursidae taxonomy'],
  ['nature-10', 'Animals & Nature', 'plant-horticulture', 'World Flora Online plus editorial review'],
  ['science-04', 'Science & Space', 'science-energy', 'International Energy Agency terminology'],
  ['science-05', 'Science & Space', 'science-weather', 'World Meteorological Organization cloud atlas'],
  ['science-06', 'Science & Space', 'science-measurement', 'BIPM SI Brochure'],
  ['science-07', 'Science & Space', 'science-anatomy', 'Foundational Model of Anatomy'],
  ['science-08', 'Science & Space', 'science-discipline', 'Wikidata field-of-study taxonomy'],
  ['science-09', 'Science & Space', 'science-earth', 'USGS Earth structure resources'],
  ['science-10', 'Science & Space', 'science-mechanics', 'OpenStax simple-machine classification'],
  ['music-04', 'Music', 'music-ensemble', 'MusicBrainz/Wikidata ensemble types'],
  ['music-05', 'Music', 'music-notation', 'Music Ontology plus editorial review'],
  ['music-08', 'Music', 'music-structure', 'Music Ontology plus editorial review'],
  ['screen-02', 'Film & TV', 'film-occupation', 'Wikidata film-crew occupation classes'],
  ['screen-04', 'Film & TV', 'film-animation', 'Wikidata animation-technique classes'],
  ['history-02', 'History', 'history-material', 'Getty AAT/Wikidata material classes'],
  ['history-05', 'History', 'history-architecture', 'Getty AAT/Wikidata fortification classes'],
  ['history-08', 'History', 'history-evidence', 'Library of Congress source-type vocabularies'],
  ['words-01', 'Words & Books', 'language-writing', 'Unicode punctuation properties'],
  ['words-05', 'Words & Books', 'language-writing', 'Unicode Script property registry'],
  ['everyday-08', 'Everyday Life', 'everyday-home', 'WordNet room synsets'],
];

const subjective = new Set(['geo-10', 'nature-06', 'nature-07', 'nature-08', 'nature-10', 'science-08', 'music-08', 'history-08']);
const report = candidates.map(([promptId, category, semanticFamily, source]) => {
  const prompt = prompts.find(item => item.id === promptId);
  const members = prompt ? entities.filter(entity => matchesPredicate(entity, prompt.where)) : [];
  const tiers = new Set(members.map(entity => rarity[promptId]?.[entity.id]?.tier).filter(Boolean));
  const accepted = Boolean(prompt) && !subjective.has(promptId);
  return {
    question: prompt?.text ?? promptId, category, semanticFamily, source,
    canonicalAnswerCount: members.length,
    aliases: members.reduce((sum, entity) => sum + entity.aliases.length, 0),
    finiteOrBroad: prompt?.coverage ?? 'research-only', difficulty: prompt?.difficulty ?? 'unrated',
    raritySpread: [...tiers], status: accepted ? 'accepted' : 'rejected-for-General',
    reason: accepted
      ? 'Objective enough for the reviewed launch bank; retained with must-accept testing and a future source-import upgrade noted.'
      : 'Useful concept, but current ontology or wording is too subjective for automatic expansion; retained only as an editorially curated prompt.',
  };
});
await mkdir(resolve(root, 'data/reports'), { recursive: true });
await writeFile(resolve(root, 'data/reports/additional-question-research.json'), JSON.stringify({ generatedAt: new Date().toISOString(), concepts: report.length, categories: [...new Set(report.map(item => item.category))].length, report }, null, 2) + '\n');
console.log(`Documented ${report.length} additional concepts across ${new Set(report.map(item => item.category)).size} categories.`);
