const { it } = require('node:test');
const assert = require('node:assert/strict');
const { pythonMatching } = require('../../lib/python-matching');
const games = [
  { slug: 'known', title: 'Known', genre: 'RPG', tags: 'open world', platforms: 'steam', year: 2025, rating: 4.5 },
  { slug: 'new', title: 'New', genre: 'RPG', tags: 'open world', platforms: 'steam', year: 2025, rating: 4.5 },
];
const taste = { history: [{ slug: 'known', rating: 4.5 }], favoriteGenres: [], preferredPlatform: '' };
it('executes Python and receives explained scores without known games', () => {
  const result = pythonMatching(games, taste);
  assert.equal(result.engine, 'python');
  assert.deepEqual(result.picks.map((pick) => pick.slug), ['new']);
  assert.equal(result.picks[0].basedOn, 'known');
  assert.ok(result.picks[0].match > 0);
});
it('uses unscored popular picks if Python is missing, fails, or times out', () => {
  for (const options of [{ executable: '/missing/checkpoint-python' }, { executable: process.execPath }, { timeout: 1 }]) {
    const result = pythonMatching(games, taste, options);
    assert.equal(result.engine, 'fallback');
    assert.deepEqual(result.picks.map((pick) => pick.slug), ['new']);
    assert.equal(result.picks[0].match, null);
    assert.equal(result.scores.length, 0);
  }
});

it('keeps dismissed games out of fallback recommendations', () => {
  const result = pythonMatching(games, { ...taste, dismissed: ['new'] }, { executable: '/missing/python' });
  assert.equal(result.engine, 'fallback');
  assert.deepEqual(result.picks, []);
});

const { matchingInput, validateOutput, pythonMatchingAsync } = require('../../lib/python-matching');
it('sends only the matching fields, excluding identity and written content', () => {
  const input = matchingInput(games, {...taste, email:'private@example.test', password_hash:'secret', history:[{...taste.history[0], user_id:8, review_text:'private'}]});
  assert.equal(JSON.stringify(input).includes('private'),false);
  assert.equal(JSON.stringify(input).includes('secret'),false);
  assert.equal(input.taste.history[0].user_id,undefined);
});
it('rejects malformed, duplicated, excluded and incomplete Python results', () => {
  const good = pythonMatching(games,taste);
  assert.equal(good.engine,'python');
  for (const mutate of [
    x => { x.picks[0].match=101; },
    x => { x.picks[0].score=-1; },
    x => { x.picks.push(x.picks[0]); },
    x => { x.picks[0].slug='known'; },
    x => { x.scores=[]; },
    x => { x.dna=[{label:'RPG',share:NaN}]; },
  ]) {
    const bad=structuredClone(good); mutate(bad);
    assert.throws(() => validateOutput(bad,games,taste));
  }
});
it('runs asynchronously and falls back on missing, invalid and timed-out execution', async () => {
  assert.equal((await pythonMatchingAsync(games,taste)).engine,'python');
  for (const options of [{executable:'/missing/python'}, {executable:process.execPath}, {timeout:1}]) {
    const result=await pythonMatchingAsync(games,taste,options);
    assert.equal(result.engine,'fallback');
    assert.equal(result.picks[0].match,null);
  }
});
