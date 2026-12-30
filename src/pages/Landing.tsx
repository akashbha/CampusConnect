import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { PwaInstallButton } from '../pwa/PwaProvider';
import { ArrowRight, ArrowUpRight, Bell, Compass, MessageCircle, Sparkles, Users } from 'lucide-react';
import './Landing.css';

export default function Landing() {
  const [paused, setPaused] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const items = page.current?.querySelectorAll('[data-reveal]');
    if (!items) return;
    if (!('IntersectionObserver' in window)) { items.forEach(item => item.classList.add('is-visible')); return; }
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    }), { threshold: .12 });
    items.forEach(item => observer.observe(item));
    return () => observer.disconnect();
  }, []);
  return <div className="cc-landing" ref={page}>

    <header className="cc-nav"><a href="#how">Explore</a><a href="#campus">Campus life</a><Link className="cc-logo" to="/">CAMPUS<span>CONNECT</span></Link><Link to="/login">Sign in</Link><Link className="cc-nav-join" to="/student/signup">Join campus <ArrowUpRight size={13}/></Link></header>
    <main>
      <section className="cc-hero"><div className="cc-hero-glow"/>
        <div className="cc-orbit" aria-hidden="true" data-paused={paused}>
          {Array.from({length: 16}, (_, index) => (
            <div className="cc-orbit-track" key={index} style={{
              '--phase': `${-(index * 4.75)}s`,
              '--tilt': `${(index % 5 - 2) * 11}deg`,
              '--crop': `${(index * 27) % 101}%`,
            } as CSSProperties}>
              <div className="cc-orbit-print">{index % 4 === 2 ? <Sparkles/> : index % 4 === 3 ? <Compass/> : <img src="/assets/hero-students.jpg" alt=""/>}</div>
            </div>
          ))}
        </div><div className="cc-hero-content"><h1><span className="cc-line"><i>Find your people.</i></span><span className="cc-line"><i>Build what matters.</i></span></h1><p>Great projects start when the right students meet. Discover teammates, mentors and ideas across RVCE.</p><Link className="cc-white-button" to="/student/signup">Start collaborating <ArrowUpRight size={15}/></Link></div>
        <div className="cc-hero-ui" aria-label="Preview of Campus Connect projects"><div className="cc-hero-ui-top"><span className="cc-mini-brand">CC.</span><span>Projects</span><span>● &nbsp; ◌ &nbsp; ◎</span></div><div className="cc-hero-ui-body"><aside><span className="cc-ui-label">COLLABORATION HUB</span><strong>Find a project that needs you.</strong><Link className="cc-ui-pill" to="/projects">Explore projects ↗</Link></aside><div className="cc-ui-list">{['Accessible campus map','Solar rover','Peer rental exchange'].map((name,i)=><div key={name}><span>0{i+1}</span><span>{name}</span><span>↗</span></div>)}</div></div></div><div className="cc-hero-bottom"><span>RVCE students · faculty · campus teams</span><button type="button" className="cc-motion-toggle" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? "Resume motion" : "Pause motion"}</button></div>
      </section>
      <section className="cc-intro" id="how" data-reveal><span className="cc-kicker">What you can do here</span><h2>One campus.<br/>More ways to build together.</h2><p>From finding a teammate to sharing your latest milestone, keep the whole journey in one place.</p></section>
      <section className="cc-feature" data-reveal><div className="cc-feature-copy"><span className="cc-kicker">01 / Discover</span><h2>Find people beyond your department.</h2><p>Search by skills, interests and availability. Meet students whose strengths make your idea stronger.</p><Link className="cc-black-button" to="/discover">Discover teammates <ArrowUpRight size={15}/></Link></div><div className="cc-feature-art"><div className="cc-match-window"><div className="cc-window-bar"><span>Suggested teammates</span><span>✦ Smart match</span></div>{[['P','Priya Sharma','Design · UX research','92%'],['R','Rahul Verma','Mechanical · prototyping','87%'],['M','Meera Nambiar','Biotechnology · data','84%']].map(([initial,name,detail,score])=><div className="cc-match-row" key={name}><span className="cc-avatar">{initial}</span><span><strong>{name}</strong><small>{detail}</small></span><b>{score}</b></div>)}<Link className="cc-match-action" to="/discover">Find a teammate <ArrowRight size={14}/></Link></div></div></section>
      <section className="cc-steps" data-reveal><div className="cc-steps-heading"><span className="cc-kicker">From idea to impact</span><h2>A simple path<br/>to doing more.</h2></div><div className="cc-step-grid">{[[Compass,'Discover','Find interesting people and projects across RVCE.'],[MessageCircle,'Connect','Send a request and start the conversation.'],[Sparkles,'Build','Share progress and celebrate what your team makes.']].map(([Icon,title,copy],i)=><article key={String(title)}><span>0{i+1}</span><Icon size={24}/><h3>{title as string}</h3><p>{copy as string}</p></article>)}</div></section>
      <section className="cc-showcase" data-reveal><div className="cc-showcase-menu"><span className="cc-kicker">YOUR WORKSPACE</span><h2>Everything moves with your team.</h2><p>Projects</p><p>Messages</p><p>Campus stories</p></div><div className="cc-showcase-screen"><div className="cc-window-bar"><span>Project board</span><span>Campus Connect</span></div><div className="cc-showcase-chart"><span>PROJECT ACTIVITY</span><div className="cc-bars">{[35,53,41,68,61,82,74,96,83,100,86,112].map((height,i)=><i key={i} style={{height}}/>)}</div></div><div className="cc-showcase-cards"><div><Users size={20}/><strong>Teammates</strong><span>Across departments</span></div><div><Bell size={20}/><strong>Updates</strong><span>Keep everyone in sync</span></div></div></div></section>
      <section className="cc-projects" data-reveal><span className="cc-kicker">Ideas in motion</span><h2>Find a project worth joining.</h2><p>Real work gets better with people from different disciplines.</p><div className="cc-project-grid"><article><span>01 / CAMPUS ACCESS</span><h3>Accessible campus wayfinding</h3><p>Design routes that work for everyone.</p><Link to="/projects">Explore project <ArrowUpRight size={15}/></Link></article><article><span>02 / SUSTAINABILITY</span><h3>Autonomous solar rover</h3><p>Build tools for smarter soil research.</p><Link to="/projects">Explore project <ArrowUpRight size={15}/></Link></article></div></section>
      <section className="cc-campus" id="campus" data-reveal><div><span className="cc-kicker">Beyond the project board</span><h2>Campus life is part of the story.</h2><p>Post a moment, share an achievement, and see what other students are building.</p><Link className="cc-black-button" to="/campus">Explore campus life <ArrowRight size={15}/></Link></div><div className="cc-story-art"><div className="cc-story-card"><span>✦</span><strong>Made something today.</strong><small>Share your story with campus</small></div><div className="cc-story-ring">CC</div></div></section>
      <section className="cc-finale" data-reveal><span className="cc-kicker">YOUR NEXT COLLABORATION STARTS HERE</span><h2>Meet your people.<br/>Make your mark.</h2><Link className="cc-white-button" to="/student/signup">Join Campus Connect <ArrowUpRight size={15}/></Link></section>
    </main><footer><strong>CAMPUS CONNECT</strong><span>R.V. College of Engineering</span><PwaInstallButton /><Link to="/login">Sign in ↗</Link></footer>
  </div>;
}
