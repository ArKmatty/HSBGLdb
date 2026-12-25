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

  blocks.forEach((block, i) => {
    if (block.t === 'li') {
      items.push(<li key={i} data-depth={Math.min(block.l ?? 1, 3)}>{block.x}</li>);
      return;
    }
    closeList();
    if (block.t === 'p') out.push(<p key={i}>{block.x}</p>);
    else {
      // The page title is the h1
      const Heading = (['h2', 'h3', 'h4'] as const)[Math.min(Math.max(block.l ?? 2, 2), 4) - 2];
      out.push(<Heading key={i}>{block.x}</Heading>);
    }
  });
  closeList();

  return <div className="patch-content">{out}</div>;
}
