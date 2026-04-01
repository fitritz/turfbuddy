import test from 'node:test'
import assert from 'node:assert/strict'

import {
  calculateSlotPrice,
  formatCountdown,
  getSlotMeta,
  recommendBestSlot,
  recommendTopSlots,
  turfs,
} from './bookingUtils.js'

test('getSlotMeta is deterministic for same input', () => {
  const turf = turfs[0]
  const one = getSlotMeta(turf, '2026-04-05', '06:00 AM')
  const two = getSlotMeta(turf, '2026-04-05', '06:00 AM')

  assert.deepEqual(one, two)
})

test('calculateSlotPrice applies multiplier safely', () => {
  const turf = turfs[0]
  const priced = calculateSlotPrice(turf, {
    availablePercent: 50,
    demand: 'Medium',
    multiplier: 1.06,
  })

  assert.equal(priced, Math.round(turf.price * 1.06))
})

test('recommendBestSlot returns a non-blocked slot for future date', () => {
  const turf = turfs[1]
  const pick = recommendBestSlot(turf, '2030-10-10')

  assert.ok(pick)
  assert.equal(pick.blocked, false)
  assert.equal(typeof pick.slot, 'string')
  assert.equal(typeof pick.adjustedPrice, 'number')
})

test('recommendTopSlots returns up to three ranked options', () => {
  const turf = turfs[2]
  const options = recommendTopSlots(turf, '2030-10-10', 11, 'any')

  assert.ok(options.length > 0)
  assert.ok(options.length <= 3)
  assert.equal(options.every((item) => item.blocked === false), true)
  assert.equal(typeof options[0].reason, 'string')
})

test('recommendTopSlots respects preferred period filter', () => {
  const turf = turfs[0]
  const options = recommendTopSlots(turf, '2030-10-10', 9, 'morning')

  assert.ok(options.length > 0)
  assert.equal(options.every((item) => item.period === 'morning'), true)
})

test('formatCountdown formats values to mm:ss', () => {
  assert.equal(formatCountdown(0), '00:00')
  assert.equal(formatCountdown(9), '00:09')
  assert.equal(formatCountdown(125), '02:05')
})
