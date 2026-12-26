import Link from 'next/link';
import Image from 'next/image';
import T from './Translated';

export default function SiteFooter() {
  return (
    <footer
      style={{
        borderTop: '1px solid var(--border-dim)',
        background: 'var(--bg-surface)',
        padding: '32px 0',
        marginTop: 'auto',
      }}
    >
       <div
         style={{
           maxWidth: 'var(--page-width)',
           margin: '0 auto',
           padding: '0 16px',
           display: 'flex',
           justifyContent: 'space-between',
           alignItems: 'center',
           flexWrap: 'wrap',
           gap: 16,
         }}
       >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
             <Image src="/logo.png" alt="Hearthstone Battlegrounds Leaderboard" width={20} height={20} style={{ objectFit: 'contain', background: 'var(--bg-surface)', borderRadius: 4 }} />
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              <T k="disclaimer" />
            </span>
          </div>
         <div style={{ display: 'flex', gap: 16, fontSize: 12 }}>
           <a href="https://ko-fi.com/arkmattydev" target="_blank" rel="noopener noreferrer" className="footer-link">
             <T k="buyCoffee" />
           </a>
           <Link
             href="https://github.com/ArKmatty/HSBGLdb"
             target="_blank"
             rel="noopener noreferrer"
             className="footer-link"
           >
             GitHub
           </Link>
         </div>
       </div>
    </footer>
  );
}
