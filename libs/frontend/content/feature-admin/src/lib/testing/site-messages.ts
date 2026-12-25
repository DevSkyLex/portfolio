import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { BilingualText } from '@vfortin/content-web-data-access/admin';

/**
 * Constant CATALOGUE
 *
 * @description
 * English catalogue of the site, which holds the French source of each text beside its translation. Read
 * from the project folder, where Vitest runs; `project.json` declares it as an input of the tests.
 *
 * @type {string}
 */
const CATALOGUE: string = '../../../../apps/web/src/locale/messages.en.xlf';

/**
 * Constant ENTITIES
 *
 * @description
 * Characters that the catalogue writes as entities.
 *
 * @type {Readonly<Record<string, string>>}
 */
const ENTITIES: Readonly<Record<string, string>> = {
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&amp;': '&',
};

/**
 * Function decode
 *
 * @description
 * Text of a catalogue element, its entities read.
 *
 * @param {string} text - Content of the element.
 *
 * @returns {string} The text.
 */
function decode(text: string): string {
  return text.replace(/&(?:lt|gt|quot|apos|amp);/g, (entity: string): string => {
    return ENTITIES[entity] ?? entity;
  });
}

/**
 * Function siteMessage
 *
 * @description
 * A text of the site in both languages, by its id. The administration repeats a few of them (the text an
 * empty setting leaves in place): its specs compare them with the catalogue, so that a rewording on the site
 * does not leave the administration behind.
 *
 * @param {string} id - Id of the message, without its `@@`.
 *
 * @returns {BilingualText} The French source and its English target.
 */
export function siteMessage(id: string): BilingualText {
  const catalogue: string = readFileSync(resolve(process.cwd(), CATALOGUE), 'utf8');
  const start: number = catalogue.indexOf(`<trans-unit id="${id}"`);
  if (start === -1) throw new Error(`No message ${id} in the catalogue of the site`);
  const unit: string = catalogue.slice(start, catalogue.indexOf('</trans-unit>', start));
  const fr: string | undefined = /<source>([\s\S]*?)<\/source>/.exec(unit)?.[1];
  const en: string | undefined = /<target>([\s\S]*?)<\/target>/.exec(unit)?.[1];
  if (fr === undefined || en === undefined) throw new Error(`The message ${id} is not translated`);
  return { fr: decode(fr), en: decode(en) };
}
