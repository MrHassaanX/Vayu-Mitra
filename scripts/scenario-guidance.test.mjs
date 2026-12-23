import test from 'node:test'
import assert from 'node:assert/strict'
import { heatIndexF, scenarioGuidance } from '../src/data/scenarioGuidance.ts'
import { astraConditions } from '../src/data/astraConditions.ts'

test('Astra sky illustrations follow humidity, pattern and NO₂ boundaries', () => {
  const sky = (label, RH, value, smoke=false) => astraConditions(
    {hour:22, values:{RH}}, {classification:{label},regression:{no2:value==null?null:{value}}}, smoke)
  for(const [i,label] of ['Low','Moderate','High'].entries()){
    for(const [humidity,boost] of [[74.9,0],[75,1],[89.9,1],[90,2]]){
      const normal=sky(label,humidity,199.99)
      assert.equal(normal.level,i+boost)
      assert.equal(sky(label,humidity,200).level,2+boost)
      assert.equal(sky(label,humidity,10,true).level,4)
    }
  }
  assert.equal(sky('High',null,220).unknown,true)
  assert.equal(sky('Low',20,null).name,'Partial data')
  assert.equal(sky('Low',20,null,true).name,'Smoke scenario')
  const levels=[sky('Low',50,1),sky('Moderate',50,1),sky('High',50,1),sky('High',80,1),sky('High',90,1)]
  for(let i=1;i<levels.length;i++){
    assert.ok(levels[i].clarity<levels[i-1].clarity)
    assert.ok(levels[i].density>levels[i-1].density)
  }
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
