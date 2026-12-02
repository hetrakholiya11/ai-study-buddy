import { Link } from 'react-router-dom';
import { Sparkle, PencilLine, AudioLines } from 'lucide-react';
import { useAuth } from '../context/authContext';
import FeatureCards from '../components/featureCard';

export default function Home() {
  const { user } = useAuth();
  return (
    <>
      <section className="hero">
        <div className="wrap hero-inner">
          <div className="hero-copy">
            <p className="eyebrow"><span /> YOUR AI STUDY WORKSPACE</p>
            <h1>Study at your<br />own pace<span>.</span></h1>
            <p className="hero-description">Get unstuck, make sense of your notes, and practice what you’ve learned. Pick up wherever you are.</p>
            <div className="actions"><Link className="btn btn-primary" to={user ? '/dashboard' : '/register'}>{user ? 'Open workspace' : 'Start studying'}</Link><a className="btn btn-secondary" href="#study-tools">Explore the tools</a></div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-orbit art-orbit-first" /><div className="art-orbit art-orbit-second" />
            <Sparkle className="art-star" size={42} strokeWidth={1.2} />
            <div className="art-notebook"><div className="art-binding"><i /><i /><i /><i /><i /></div>
              <div className="art-page"><PencilLine size={21} /><span>Things to figure out</span><i /><i /><i /><i /><i /><div className="art-diagram"><b /><b /><b /></div></div>
            </div>
            <div className="art-note"><AudioLines size={24} /><span>One idea at a time.</span></div>
            <span className="art-dot" /><span className="art-cross">+</span>
          </div>
        </div>
      </section>
      <section className="wrap tools-section" id="study-tools">
        <div className="section-heading"><h2>What are you working on?</h2><p>Start with the tool that fits your next study session.</p></div>
        <FeatureCards />
      </section>
    </>
  );
}
