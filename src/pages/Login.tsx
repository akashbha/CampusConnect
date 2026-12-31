import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Building2, GraduationCap } from 'lucide-react';
import LoginShell from '../components/common/LoginShell';

const portals = [
  { title: 'Student', description: 'Projects, peers and campus life', path: '/student/login', icon: GraduationCap },
  { title: 'Faculty', description: 'Mentoring and research', path: '/professor/login', icon: BookOpen },
  { title: 'Institution', description: 'Campus administration and notices', path: '/institution/login', icon: Building2 },
];

export default function Login() {
  return (
    <LoginShell title="Choose your portal" eyebrow="Campus Connect access" subtitle="Select your role to sign in or create an account." portal>
      <nav className="login-portals" aria-label="Sign-in portals">
        {portals.map(({ title, description, path, icon: Icon }) => (
          <Link className="login-portal-link" to={path} key={path}>
            <span className="login-portal-icon"><Icon size={23} aria-hidden="true" /></span>
            <span><strong>{title}</strong><small>{description}</small></span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        ))}
      </nav>
      {import.meta.env.DEV && <p className="mt-6 text-sm"><Link to="/demo-login" className="font-semibold text-brand-700 underline">Open demo accounts</Link></p>}
    </LoginShell>
  );
}
