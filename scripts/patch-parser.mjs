/** Turns Blizzard news articles into Battlegrounds-only plain text blocks (never HTML). */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
  if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? all;
  return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
});

const BLOCK_TAGS = /^(p|div|ul|ol|li|h[1-6]|table|tr|br|aside)$/;

/** [{ t: 'h', l: level, x } | { t: 'li', l: depth, x } | { t: 'p', x }] */
export function toBlocks(html) {
  const blocks = [];
  let text = '';
  let depth = 0;
  let type = { t: 'p' };
  const flush = () => {
    const x = decode(text).replace(/\s+/g, ' ').trim()
      .replace(/ ?·$/, '').replace(/· (?=·)/g, '· — '); // table rows: mark empty cells
    if (x) blocks.push({ ...type, x });
    text = '';
  };

  const clean = html.replace(/<(script|style|iframe)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, '');
  for (const [token, closing, name = ''] of clean.matchAll(/<(\/?)([a-z0-9]+)[^>]*>|[^<]+|</gi)) {
    const tag = name.toLowerCase();
    if (!tag) { text += token; continue; }
    if ((tag === 'td' || tag === 'th') && closing) { text = `${text.trim()} · `; continue; }
    if (!BLOCK_TAGS.test(tag)) continue;

    flush();
    if (tag === 'ul' || tag === 'ol') depth = Math.max(0, depth + (closing ? -1 : 1));
    if (/^h\d$/.test(tag)) type = closing ? { t: 'p' } : { t: 'h', l: Number(tag[1]) };
    else if (tag === 'li') type = closing ? { t: 'p' } : { t: 'li', l: Math.max(1, depth) };
    // Accordion titles are the subheadings of the balance changes
    else if (tag === 'div') type = token.includes('panel-title') ? { t: 'h', l: 3 } : { t: 'p' };
    else if (tag === 'ul' || tag === 'ol') type = { t: 'p' };
  }
  flush();
  return blocks;
}

const SEASON_TITLE = /battlegrounds season \d+/i;
const PATCH_TITLE = /patch notes/i;

export function battlegroundsBlocks(blocks, title) {
  const out = [];
  let section = '';
  let keep = false;
  let bugHeading = null;

  for (const block of blocks) {
    if (block.t === 'h' && block.l <= 2) {
      section = block.x;
      bugHeading = /bug fix/i.test(section) ? block : null;
      keep = !bugHeading && /battlegrounds/i.test(section)
        // Season news names other things "Battlegrounds ..." too, such as a rewards track
        && (PATCH_TITLE.test(title) || /battlegrounds (updates|season)/i.test(section));
    } else if (block.t === 'h' && block.l === 3 && /bug fix/i.test(section)) {
      keep = /battlegrounds/i.test(block.x);
      if (keep && bugHeading) { out.push(bugHeading); bugHeading = null; }
    }
    if (keep) out.push(block);
  }

  if (out.length || PATCH_TITLE.test(title)) return out;
  // A season announcement with no section of its own is about Battlegrounds from top to bottom
  return blocks.filter((b) => b.x !== 'DISCOVER');
}

/** Rows for the patch_notes table. Throws when the source no longer looks as expected. */
export function toRows(articles) {
  if (!Array.isArray(articles) || articles.length === 0) throw new Error('articleList returned no articles');

  const rows = articles
    .filter((a) => PATCH_TITLE.test(a.title) || SEASON_TITLE.test(a.title))
    .map((a) => ({
      id: String(a.blogId),
      title: a.title,
      url: `https://hearthstone.blizzard.com/en-us/news/${a.blogId}/${a.slug}`,
      image_url: a.thumbnail?.url?.startsWith('https://') ? a.thumbnail.url : null,
      summary: a.summary?.trim() || null,
      published_at: new Date(a.publish).toISOString(),
      blocks: battlegroundsBlocks(toBlocks(a.content || ''), a.title),
    }))
    .filter((row) => row.blocks.length > 0);

  if (rows.length === 0) throw new Error(`No Battlegrounds content in ${articles.length} articles`);
  return rows;
}
