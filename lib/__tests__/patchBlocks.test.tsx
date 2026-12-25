import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PatchBlocks from '../../components/PatchBlocks';

describe('PatchBlocks', () => {
  it('groups list items, caps headings below h1 and escapes text', () => {
    const html = renderToStaticMarkup(<PatchBlocks blocks={[
      { t: 'h', l: 6, x: 'Deep' }, { t: 'li', l: 1, x: 'a' }, { t: 'li', l: 5, x: '<insert>' }, { t: 'p', x: 'end' },
    ]} />);
    expect(html).toBe('<div class="patch-content"><h4>Deep</h4><ul><li data-depth="1">a</li><li data-depth="3">&lt;insert&gt;</li></ul><p>end</p></div>');
  });

  it('boxes a dev comment until the next card and labels old/new values', () => {
    const html = renderToStaticMarkup(<PatchBlocks blocks={[
      { t: 'p', x: 'Dev Comment: why' }, { t: 'p', x: 'more' }, { t: 'p', x: 'Card' }, { t: 'li', x: 'New: 3/3.' },
    ]} />);
    expect(html).toContain('<p>why</p><p>more</p></aside><p class="patch-subject">Card</p>');
    expect(html).toContain('<li data-depth="1" class="is-new"><b>New:</b> 3/3.</li>');
  });
});
