import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowRight } from 'lucide-react';
import './Landing.css';

export default function Landing() {
  return <div className="campus-home">
    <header><Link className="brand" to="/"><b>cc.</b><span>Campus Connect<small>R.V. College of Engineering</small></span></Link><nav><a href="#explore">How it works</a>{import.meta.env.DEV && <Link to="/demo-login">Explore demo</Link>}<Link to="/login">Sign in ↗</Link></nav></header>
    <main>
      <section className="hero">
        <div><p className="eyebrow">Different departments. Shared ambition.</p><h1>Your next project<br/>starts with<br/><em>your people.</em></h1><p className="intro">The coder for your idea. The designer for your team. The mentor who helps it happen. Find them here, across campus.</p><div className="actions"><Link className="primary" to="/register">Find your people <ArrowRight size={18}/></Link>{import.meta.env.DEV && <Link to="/demo-login">Take a look around ↗</Link>}</div><p className="footnote">For RVCE students, faculty and campus teams.</p></div>
        <div className="board" aria-label="Example collaboration board"><div className="board-title"><span>THE COLLABORATION BOARD</span><span>Example</span></div><article><div className="eyebrow">Project spotlight · 01</div><h2>A better way<br/>to get around campus.</h2><p>Imagine a student team building an accessible campus map, one route at a time.</p><div className="tags"><span>Open source</span><span>Campus life</span></div><div className="roles"><small>THE TEAM NEEDS</small><p>Frontend developer <ArrowUpRight size={16}/></p><p>UX designer <ArrowUpRight size={16}/></p></div></article><p className="note">↗ &nbsp; Good ideas cross departments.<br/><span>Bring your skills. Find a fresh perspective.</span></p><div className="board-bottom"><span>DISCOVER</span><span>CONNECT</span><span>BUILD</span></div></div>
      </section>
      <section className="explore" id="explore"><p className="eyebrow">Make something together</p><h2>A whole campus of possibilities.</h2><div className="paths">{[
        ['01', 'Find your collaborators', 'Explore students across departments. Find the skills, interests and availability your project needs.', '/discover', 'Explore the network'],
        ['02', 'Give your idea a team', 'Share a project, send a collaboration request and start chatting when your teammate accepts.', '/projects', 'Browse projects'],
        ['03', 'Stay close to campus', 'Follow official announcements, connect with faculty mentors and discover opportunities across college.', '/announcements', 'Read announcements']
      ].map(([number,title,description,url,label])=><article key={number}><span className="number">{number}</span><h3>{title}</h3><p>{description}</p><Link to={url}>{label} <ArrowUpRight size={16}/></Link></article>)}</div></section>
      <section className="invite"><div><p className="eyebrow">Start with a conversation</p><h2>What could you build<br/>with the right team?</h2></div><Link className="primary" to="/register">Join your campus <ArrowRight size={18}/></Link></section>
    </main><footer><span>Campus Connect · RVCE</span><span>Built for the people who build together.</span><Link to="/login">Sign in ↗</Link></footer>
  </div>;
}
