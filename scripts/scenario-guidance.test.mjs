import test from 'node:test'
import assert from 'node:assert/strict'
import { heatIndexF, scenarioGuidance } from '../src/data/scenarioGuidance.ts'
import { astraConditions } from '../src/data/astraConditions.ts'

test('Astra keeps the three predicted skies distinct even with missing or extreme inputs', () => {
  const sky = (label, RH, value) => astraConditions(
    {hour:22, values:{RH}}, {classification:label?{label}:null, regression:{no2:value==null?null:{value}}})
  for (const rh of [null,0,60,75,90,100]){
    for (const gas of [null,0,199.99,200,400]){
      const [low, mid, high] = ['Low','Moderate','High'].map(label=>sky(label,rh,gas))
      assert.ok(low.clarity>.5 && mid.clarity>0 && mid.clarity<.5)
      assert.equal(high.clarity,0)
      assert.ok(low.density<mid.density && mid.density<high.density)
      assert.ok(low.veil<mid.veil && mid.veil<high.veil)
    }
  }
  assert.equal(sky(null,50,140).label,'Unknown')
  assert.ok(sky('High',0,0).density>sky('Moderate',100,400).density)
  assert.ok(sky('Moderate',0,0).density>sky('Low',100,400).density)
})

test('shade heat index matches the NWS 95°F / 50% example', () => {
  assert.equal(Math.round(heatIndexF(35, 50)), 105)
  assert.equal(heatIndexF(20, 50), null)
  assert.equal(heatIndexF(35, 101), null)
})

test('Scenario guidance preserves missing estimates and handles simultaneous heat and air flags', () => {
  const reading = { values: { T: 35, RH: 50 } }
  const missing = scenarioGuidance(reading, { regression: { co: null, no2: null } })
  assert.equal(missing.airTitle, 'Incomplete air comparison')
  assert.equal(missing.combined, null)
  const flagged = scenarioGuidance(reading, { regression: { co: { value: 35 }, no2: { value: 200 } } })
  assert.deepEqual(flagged.flags, ['CO', 'NO₂'])
  assert.equal(flagged.heatTitle, 'Danger')
  assert.ok(flagged.combined)
})
