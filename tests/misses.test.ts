import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MISSES } from '../lib/misses.ts';
import { DEFAULT_CANDIDATES, CANDIDATE_NAMES } from '../lib/candidates.ts';

test('misses : une fiche pour chacune des 31 régions', () => {
  assert.equal(Object.keys(MISSES).length, DEFAULT_CANDIDATES.length);
  for (const region of DEFAULT_CANDIDATES) {
    assert.ok(MISSES[region], `fiche manquante pour ${region}`);
  }
});

test('misses : noms cohérents avec CANDIDATE_NAMES', () => {
  for (const region of DEFAULT_CANDIDATES) {
    assert.equal(MISSES[region].name, CANDIDATE_NAMES[region], `nom incohérent pour ${region}`);
  }
});

test('misses : âges entiers plausibles', () => {
  for (const region of DEFAULT_CANDIDATES) {
    const { age } = MISSES[region];
    assert.ok(Number.isInteger(age) && age >= 17 && age <= 38, `âge inattendu pour ${region} : ${age}`);
  }
});

test('misses : tailles au format « 1,XX m »', () => {
  for (const region of DEFAULT_CANDIDATES) {
    assert.match(MISSES[region].height, /^1,\d{2} m$/, `taille inattendue pour ${region}`);
  }
});
