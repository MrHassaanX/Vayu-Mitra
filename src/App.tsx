import { useRef, useState } from 'react'
import { ArrowUp } from 'lucide-react'
import { Hero } from './components/Hero'
import { ImpactCard } from './components/ImpactCard'
import type { Prediction } from './data/modelTypes'
import Navigation, { Brand } from './components/Navigation'
import { useExperience } from './hooks/useExperience'
import { useReducedMotion } from './hooks/useMedia'
import { useTrainedModels } from './hooks/useTrainedModels'
import { ModelLab } from './sections/ModelLab'
import { TrainedPerformance } from './sections/TrainedPerformance'
import { ArchiveExplorer } from './sections/ArchiveExplorer'
import { RealPatterns } from './sections/RealPatterns'
import { RealRecords } from './sections/RealRecords'

export default function App() {
  const root = useRef<HTMLDivElement>(null)
  const [prediction, setPrediction] = useState<Prediction>()
  const [labRequest, setLabRequest] = useState<{ index: number; revision: number } | null>(null)
  const reducedMotion = useReducedMotion()
  const { state: trained, retry } = useTrainedModels()
  const ready = trained.status === 'ready' ? trained : null

  useExperience(root, reducedMotion)

  function useHourInLab(index: number) {
    setLabRequest((current) => ({ index, revision: (current?.revision ?? 0) + 1 }))
  }

  return (
    <div ref={root}>
      <a className="skip-link" href="#lab">Skip to prediction</a>
      <Navigation modelsStatus={trained.status} />
      <main>
        <Hero pattern={ready ? prediction?.classification?.label : undefined} reducedMotion={reducedMotion} pollutants={ready ? Object.keys(ready.bundle.regression).length : undefined} samples={ready?.hours.length} />
        <div className="workspace">
          <div className="wrap">
            <ModelLab onPrediction={setPrediction} bundle={ready?.bundle} hours={ready?.hours} loading={trained.status === 'loading'} onRetry={retry} request={labRequest} />
            {ready && <>
              <ArchiveExplorer bundle={ready.bundle} hours={ready.hours} onUseHour={useHourInLab} />
              {prediction && <ImpactCard prediction={prediction} hours={ready.hours} />}
              <RealPatterns bundle={ready.bundle} hours={ready.hours} />
              <TrainedPerformance bundle={ready.bundle} hours={ready.hours} onUseHour={useHourInLab} />
              <RealRecords bundle={ready.bundle} hours={ready.hours} onUseHour={useHourInLab} />
            </>}
          </div>
        </div>
      </main>
      <footer className="site-footer">
        <div className="wrap footer-inner">
          <Brand />
          <p><a href="https://archive.ics.uci.edu/dataset/360/air%20quality" target="_blank" rel="noreferrer">UCI Air Quality</a> <span>·</span> <a href="https://science.nasa.gov/svs/blue-marble-a-seamless-image-mosaic-of-the-earth-wms/" target="_blank" rel="noreferrer">NASA Blue Marble</a> <span>·</span> <a href="https://science.nasa.gov/svs/earth-at-night-wms/" target="_blank" rel="noreferrer">NASA Earth at Night</a></p>
          <a href="#home" className="text-link">Back to top <ArrowUp size={15} /></a>
        </div>
      </footer>
    </div>
  )
}
