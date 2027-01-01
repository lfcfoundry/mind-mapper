import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// A second function with the same name silently replaces the first (0.37.6 broke every click on the map this way).
test('no source file declares the same top-level function twice', () => {
  const root = new URL('../src/js/', import.meta.url);
  for (const file of readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.js'))) {
    const names = [...readFileSync(new URL(file, root), 'utf8').matchAll(/^(?:export )?(?:async )?function\*? ?([\w$]+)/gm)].map((m) => m[1]);
    assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], file);
  }
});
