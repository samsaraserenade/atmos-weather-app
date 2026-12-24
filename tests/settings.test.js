import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES_MAX, homeKey, keptFor, placeFor, placesOf, shownKey } from '../src/settings.js';

const here = { lat: 51.5, lon: -0.13, label: 'London', mode: 'manual' };
const lisbon = { id: 'om2267057', name: 'Lisbon', sub: 'Portugal', country: 'PT', lat: 38.7, lon: -9.1 };

test('places: checked, none twice, never "here", at most twelve', () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, lat: i, lon: i }));
  assert.equal(placesOf({ places: many }).length, PLACES_MAX);
  assert.deepEqual(placesOf({ places: [lisbon, lisbon, { ...lisbon, id: 'here' }, { id: 'bad', lat: 200, lon: 0 }, null] }), [lisbon]);
  assert.deepEqual(placesOf({ places: 'nope' }), []);
});

test('home is your location, else your first place; the place shown is the one chosen while it\'s there', () => {
  assert.equal(homeKey({ places: [lisbon] }, here), 'here');
  assert.equal(homeKey({ places: [lisbon] }, null), lisbon.id);
  assert.equal(homeKey({}, null), null);
  assert.deepEqual(placeFor('home', {}, here), { key: 'here', name: 'London', sub: 'Your location', lat: 51.5, lon: -0.13, here: true });
  assert.equal(placeFor(lisbon.id, { places: [lisbon] }, here).name, 'Lisbon');
  assert.equal(placeFor('gone', { places: [lisbon] }, here), null);
  assert.equal(shownKey({ places: [lisbon], shown: lisbon.id }, here), lisbon.id);
  assert.equal(shownKey({ places: [], shown: lisbon.id }, here), 'here', 'removed: home');
  assert.equal(keptFor({ 'forecast:here': { at: 1 } }, 'here').at, 1);
  assert.equal(keptFor({ 'forecast:here': null }, 'here'), null);
});
