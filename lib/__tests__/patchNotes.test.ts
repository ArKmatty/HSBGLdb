import { describe, it, expect } from 'vitest';
import { toBlocks, battlegroundsBlocks, toRows } from '../../scripts/patch-parser.mjs';

// Mirrors the structure of real Blizzard articles (accordion panels, nested lists, entities)
const PATCH = `
<p>Intro about the whole game.</p>
<h2>Hearthstone Updates</h2><ul><li>Standard card</li></ul>
<h2>Battlegrounds Updates</h2>
<p><em>Dev Comment: buffs &#38; nerfs.</em></p>
<div class="panel-group"><div class="panel-title"><a href="#m">Minion Pool</a></div>
<div class="panel-body"><h4>Returning</h4><ul><li>Air Baller<ul><li>New: 3/3.</li></ul></li></ul></div></div>
<h3>Minion Updates</h3><p>Attack&#160;&#62; Health<br />second line</p>
<h2>Arena Updates</h2><p>Arena only.</p>
<h2>Bug Fixes and Game Improvements</h2>
<h3>Hearthstone</h3><ul><li>Fixed a card.</li></ul>
<h3>Battlegrounds</h3><ul><li>Fixed Huntmaster.</li></ul>
<h3>Cosmetics</h3><ul><li>Fixed a skin.</li></ul>`;

const article = (over: Record<string, unknown> = {}) => ({
  blogId: 24323167, slug: '3722-patch-notes', title: '37.2.2 Patch Notes', content: PATCH,
  summary: 'Summary', publish: Date.UTC(2026, 11, 10), thumbnail: { url: 'https://bnetcmsus-a.akamaihd.net/t.jpg' }, ...over,
});

const texts = (blocks: { x: string }[]) => blocks.map(b => b.x);

describe('patch note parser', () => {
  it('turns HTML into plain text blocks, keeping headings and list depth', () => {
    expect(toBlocks('<h3>A &#38; B</h3><ul><li>one<ul><li>two</li></ul></li></ul><table><tr><th>Level</th><td>XP</td></tr></table><style>x{}</style>'))
      .toEqual([
        { t: 'h', l: 3, x: 'A & B' }, { t: 'li', l: 1, x: 'one' }, { t: 'li', l: 2, x: 'two' },
        { t: 'p', x: 'Level · XP' },
      ]);
  });

  it('keeps the whole Battlegrounds section and its bug fixes, nothing else', () => {
    expect(texts(battlegroundsBlocks(toBlocks(PATCH), '37.2.2 Patch Notes'))).toEqual([
      'Battlegrounds Updates', 'Dev Comment: buffs & nerfs.', 'Minion Pool', 'Returning', 'Air Baller', 'New: 3/3.',
      'Minion Updates', 'Attack > Health', 'second line',
      'Bug Fixes and Game Improvements', 'Battlegrounds', 'Fixed Huntmaster.',
    ]);
  });

  it('keeps a season announcement whole when it has no Battlegrounds section of its own', () => {
    const html = '<p>Season 14 is coming.</p><h4>DISCOVER</h4><h2>New Heroes</h2><p>Xavius</p><h2>New Battlegrounds Rewards Track</h2><p>Track</p>';
    expect(texts(battlegroundsBlocks(toBlocks(html), 'Announcing Battlegrounds Season 14: Dark Gifts!')))
      .toEqual(['Season 14 is coming.', 'New Heroes', 'Xavius', 'New Battlegrounds Rewards Track', 'Track']);
  });

  it('builds rows for patches and season news with Battlegrounds content only', () => {
    const rows = toRows([
      article(),
      article({ blogId: 2, title: '35.4 Patch Notes', content: '<h2>Arena Updates</h2><p>x</p>' }),
      article({ blogId: 3, title: 'Get Ready for Hearthstone Esports!' }),
      article({ blogId: 4, title: 'Patch 37.2 Is Now Live: Battlegrounds Season 15', content: '<h2>Battlegrounds Season 15 Begins!</h2><p>New</p><h2>Arena Update</h2><p>no</p>' }),
    ]);
    expect(rows.map(r => r.id)).toEqual(['24323167', '4']);
    expect(rows[0]).toMatchObject({
      url: 'https://hearthstone.blizzard.com/en-us/news/24323167/3722-patch-notes',
      published_at: '2026-12-10T00:00:00.000Z', image_url: 'https://bnetcmsus-a.akamaihd.net/t.jpg',
    });
    expect(texts(rows[1].blocks)).toEqual(['Battlegrounds Season 15 Begins!', 'New']);
  });

  it('fails loudly when the source changes shape', () => {
    expect(() => toRows({ error: 'Not Found' })).toThrow();
    expect(() => toRows([])).toThrow();
    expect(() => toRows([article({ title: 'Esports news' })])).toThrow();
  });
});
