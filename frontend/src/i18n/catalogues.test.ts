import { describe, expect, it } from 'vitest';
import { az } from './locales/az';
import { en } from './locales/en';
import { ru } from './locales/ru';

type Tree = { [key: string]: string | Tree };

/** Every leaf key ("admin.nav.users") with its value. */
function flatten(tree: Tree, prefix = ''): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object') {
      for (const [k, v] of flatten(value, path)) out.set(k, v);
    } else {
      out.set(path, value);
    }
  }
  return out;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((match) => match[1]).sort();
}

const catalogues = { ru, en, az } as Record<string, Tree>;
const allKeys = [...new Set(Object.values(catalogues).flatMap((c) => [...flatten(c).keys()]))].sort();

describe('translation catalogues', () => {
  it('has catalogues with keys to compare', () => {
    expect(allKeys.length).toBeGreaterThan(10);
    expect(allKeys).toContain('client.link.openUntil');
  });

  it.each(Object.keys(catalogues))('the %s catalogue has every key of all three, as a non-empty text', (name) => {
    const flat = flatten(catalogues[name]);
    const missing = allKeys.filter((key) => !flat.has(key));
    const notText = allKeys.filter((key) => flat.has(key) && (typeof flat.get(key) !== 'string' || !(flat.get(key) as string).trim()));
    expect({ missing, notText }).toEqual({ missing: [], notText: [] });
  });

  it('uses the same {{placeholders}} for a key in every language', () => {
    const english = flatten(en);
    const mismatched = allKeys.filter((key) => {
      const reference = placeholders(String(english.get(key)));
      return [ru, az].some((c) => JSON.stringify(placeholders(String(flatten(c as Tree).get(key)))) !== JSON.stringify(reference));
    });
    expect(mismatched).toEqual([]);
  });
});
