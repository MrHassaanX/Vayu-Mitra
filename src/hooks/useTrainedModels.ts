import { useEffect, useState } from 'react'
import { decodeHour, MODEL_INPUTS, MODEL_TARGETS } from '../data/modelInference'
import type { ModelArchive, ModelParameters, RecordHour } from '../data/modelTypes'

type ModelsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; bundle: ModelParameters; hours: RecordHour[] }

async function loadJson<T>(file: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(import.meta.env.BASE_URL + 'model-data/' + file, { signal })
  if (!response.ok) throw new Error('Model asset could not be loaded')
  return response.json()
}

export function useTrainedModels() {
  const [state, setState] = useState<ModelsState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      loadJson<ModelParameters>('models.json', controller.signal),
      loadJson<ModelArchive>('archive.json', controller.signal),
    ]).then(([bundle, archive]) => {
      if (controller.signal.aborted) return
      if (bundle.version !== 2 || archive.version !== 2 || archive.rows.length < 2
        || archive.features.join() !== MODEL_INPUTS.join() || archive.targets.join() !== MODEL_TARGETS.join()) {
        throw new Error('Unsupported model asset schema')
      }
      setState({ status: 'ready', bundle, hours: archive.rows.map(decodeHour) })
    }).catch(() => {
      if (!controller.signal.aborted) setState({ status: 'error' })
    })
    return () => controller.abort()
  }, [attempt])

  return {
    state,
    retry: () => {
      setState({ status: 'loading' })
      setAttempt((value) => value + 1)
    },
  }
}
