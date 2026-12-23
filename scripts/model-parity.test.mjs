import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { adjacentHour, archiveEstimate, decodeHour, MODEL_INPUTS, MODEL_TARGETS, makeScenario, predictReading } from '../src/data/modelInference.ts'

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
const bundle = read('../public/model-data/models.json')
const hours = read('../public/model-data/archive.json').rows.map(decodeHour)
const expected = read('./model-reference.json')

function close(actual, reference) {
  if (reference === null) assert.equal(actual, null)
  else assert.ok(actual !== null && Math.abs(actual - reference) <= 1e-8 * Math.max(1, Math.abs(reference)), `${actual} != ${reference}`)
}

test('portable inference matches both sklearn pipelines on held-out hours', () => {
  for (const reference of expected) {
    const reading = hours[reference.index]
    const result = predictReading(bundle, reading, adjacentHour(reading, hours[reference.index - 1]))
    if (reference.probabilities) {
      assert.equal(result.classification.label, reference.label)
      bundle.classifier.classes.forEach((label, index) => close(result.classification.probabilities[label], reference.probabilities[index]))
    }
    const withoutHistory = predictReading(bundle, reading)
    for (const key of MODEL_TARGETS) {
      close(result.regression[key]?.value ?? null, reference.outputs[key].value)
      close(withoutHistory.regression[key]?.value ?? null, reference.outputs[key].basic)
      if (reference.outputs[key].recent !== null) assert.equal(result.regression[key].method, 'previous-hour')
      else if (reference.outputs[key].basic !== null) assert.equal(result.regression[key].method, 'sensor-only')
    }
  }
})

test('blank sensors remain missing, zero is accepted, and invalid submissions are rejected', () => {
  const values = Object.fromEntries(MODEL_INPUTS.map((key) => [key, '']))
  assert.equal(makeScenario(values, '12'), null)
  values.T = '0'
  const scenario = makeScenario(values, '12')
  assert.equal(scenario.values.T, 0)
  assert.equal(scenario.values.RH, null)
  assert.equal(makeScenario(values, '24'), null)
  assert.equal(makeScenario({ ...values, RH: '101' }, '12'), null)
  assert.equal(makeScenario({ ...values, AH: '-200' }, '12'), null)
  const result = predictReading(bundle, scenario)
  assert.ok(result.classification)
  assert.equal(result.regression.co, null)
})

test('browser predictions reproduce the reported scores on each chronological holdout', () => {
  const archive = hours.map((reading, index) => ({
    reading,
    output: predictReading(bundle, reading, adjacentHour(reading, hours[index - 1])),
  }))
  const classification = bundle.metrics.classification
  const cases = archive.slice(classification.evaluation[0], classification.evaluation[1] + 1)
  assert.equal(cases.length, classification.count)
  const correct = cases.filter(({ reading, output }) => reading.label === output.classification.label).length
  close(correct / cases.length, classification.accuracy)
  const f1 = bundle.classifier.classes.map((label) => {
    const actual = cases.filter(({ reading }) => reading.label === label)
    const truePositive = actual.filter(({ output }) => output.classification.label === label).length
    const predicted = cases.filter(({ output }) => output.classification.label === label).length
    return 2 * truePositive / (actual.length + predicted)
  })
  close(f1.reduce((sum, value) => sum + value, 0) / f1.length, classification.macroF1)

  for (const target of MODEL_TARGETS) {
    const [first, last] = bundle.regression[target].evaluation
    const pairs = archive.slice(first, last + 1).flatMap(({ reading, output }) => {
      const actual = reading.measured[target]
      const prediction = output.regression[target]
      return actual !== null && prediction ? [{ actual, ...prediction }] : []
    })
    const report = bundle.metrics.regression[target]
    assert.equal(pairs.length, report.count)
    assert.equal(pairs.filter(({ method }) => method === 'previous-hour').length, report.recentCount)
    const mean = pairs.reduce((sum, { actual }) => sum + actual, 0) / pairs.length
    const absolute = pairs.reduce((sum, { actual, value }) => sum + Math.abs(actual - value), 0)
    const squared = pairs.reduce((sum, { actual, value }) => sum + (actual - value) ** 2, 0)
    const total = pairs.reduce((sum, { actual }) => sum + (actual - mean) ** 2, 0)
    close(absolute / pairs.length, report.mae)
    close(Math.sqrt(squared / pairs.length), report.rmse)
    close(1 - squared / total, report.r2)
  }
  assert.equal(archiveEstimate(bundle, hours, classification.evaluation[0], 'nmhc'), null)
  assert.ok(archiveEstimate(bundle, hours, bundle.regression.nmhc.evaluation[0], 'nmhc') !== null)
})

