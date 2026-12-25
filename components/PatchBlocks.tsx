import type { ReactNode } from 'react';
import type { PatchBlock } from '@/lib/patchNotes';

/** Renders stored patch text; consecutive list items share one list. */
export default function PatchBlocks({ blocks }: Readonly<{ blocks: PatchBlock[] }>) {
  const out: ReactNode[] = [];
  let items: ReactNode[] = [];
  const closeList = () => {
    if (items.length) out.push(<ul key={`list-${out.length}`}>{items}</ul>);
    items = [];
  };

  const DEV = /^dev(eloper)? comment:\s*/i;
  // A paragraph followed by a list names what the list changes (a card, a hero)
  const isSubject = (i: number) => blocks[i]?.t === 'p' && blocks[i + 1]?.t === 'li' && blocks[i].x.length <= 80;

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (block.t === 'li') {
      const [, label, rest] = /^(Old|New):\s*([\s\S]*)$/.exec(block.x) ?? [];
      items.push(
        <li key={i} data-depth={Math.min(block.l ?? 1, 3)} className={label === 'New' ? 'is-new' : undefined}>
          {label ? <><b>{label}:</b> {rest}</> : block.x}
        </li>,
      );
      continue;
    }
    closeList();
    if (block.t === 'p' && DEV.test(block.x)) {
      const paragraphs = [<p key={i}>{block.x.replace(DEV, '')}</p>];
      while (blocks[i + 1]?.t === 'p' && !isSubject(i + 1) && !DEV.test(blocks[i + 1].x)) {
        i++;
        paragraphs.push(<p key={i}>{blocks[i].x}</p>);
      }
      out.push(<aside key={`dev-${i}`} className="dev-comment"><span className="dev-comment-title">Dev Comment</span>{paragraphs}</aside>);
    } else if (block.t === 'p') {
      out.push(<p key={i} className={isSubject(i) ? 'patch-subject' : undefined}>{block.x}</p>);
    } else {
      // The page title is the h1
      const Heading = (['h2', 'h3', 'h4'] as const)[Math.min(Math.max(block.l ?? 2, 2), 4) - 2];
      out.push(<Heading key={i}>{block.x}</Heading>);
    }
  }
  closeList();

  return <div className="patch-content">{out}</div>;
}
