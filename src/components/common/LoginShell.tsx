import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import './LoginShell.css';

type LoginShellProps = {
  title: string;
  subtitle: string;
  eyebrow: string;
  portal?: boolean;
  children: ReactNode;
};

export default function LoginShell({ title, subtitle, eyebrow, portal = false, children }: LoginShellProps) {
  return (
    <div className="login-shell">
      <aside className="login-scene" aria-label="Campus Connect">
        <Link to="/" className="login-brand">
          <img src="/rvce-logo.png" alt="" />
          <span>Campus Connect</span>
        </Link>
        <div className="login-scene-copy">
          <p className="login-scene-kicker"><span /> THE CAMPUS NETWORK</p>
          <p className="login-scene-title">A campus full of<br />{' '}possibilities.</p>
          <p className="login-scene-description">Find your people, share ideas, and connect across your college.</p>
        </div>
        <div className="login-scene-credit">Campus Connect · R.V. College of Engineering</div>
      </aside>
      <main className="login-main">
        <div className="login-main-inner">
          <div className="login-mobile-brand">
            <Link to="/" className="login-brand"><img src="/rvce-logo.png" alt="" /><span>Campus Connect</span></Link>
          </div>
          <Link className="login-back" to={portal ? '/' : '/login'}>
            <ArrowLeft size={16} aria-hidden="true" /> {portal ? 'Back to home' : 'All portals'}
          </Link>
          <header className="login-heading">
            <p className="login-eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </header>
          <div className="login-content">{children}</div>
        </div>
      </main>
    </div>
  );
}
