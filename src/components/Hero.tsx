import { ArrowDown, ArrowUpRight, Radar } from 'lucide-react'
import { GlobeStage } from './GlobeStage'

import type { Pattern } from '../data/modelTypes'

export function Hero({ reducedMotion, pollutants, samples, pattern }: { reducedMotion: boolean; pollutants?: number; samples?: number; pattern?: Pattern }) {
  return (
    <section className="hero" id="home" aria-labelledby="hero-title">
      <div className="hero-ambient" aria-hidden="true" />
      <div className="hero-grid wrap">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow"><span><Radar size={14} /></span> AIR QUALITY OBSERVATORY</p>
          <h1 id="hero-title"><span>Read the air.</span><span><em>Test the model.</em></span></h1>
          <p className="hero-subtitle">Estimate five pollutants from sensor readings. Check the estimates against measurements from the original field study.</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#lab">Run a prediction <ArrowUpRight size={17} /></a>
            {samples !== undefined && <a className="button button-quiet" href="#forecast">Explore recorded data</a>}
          </div>
        </div>
        <GlobeStage pattern={pattern} reducedMotion={reducedMotion} />
      </div>
      <div className="hero-footer wrap">
        <a href="#lab" className="scroll-cue"><span><ArrowDown size={15} /></span>Prediction workspace</a>
        <span className="hero-footer-rule" />
        {samples !== undefined && <div className="hero-ledger" aria-label="Model and archive summary"><span><strong>{pollutants}</strong> Modelled pollutants</span><span><strong>{samples.toLocaleString('en')}</strong> Recorded hours</span></div>}
      </div>
    </section>
  )
}
