export const turfs = [
  {
    id: 'arena-a',
    name: 'Arena A',
    sport: '5v5 Football',
    price: 999,
    rating: 4.8,
    location: 'Sector 62, Noida',
    amenities: ['Floodlights', 'Parking', 'Changing Room'],
    sportType: 'football',
    awayDistance: '2.1 km',
  },
  {
    id: 'court-b',
    name: 'Court B',
    sport: 'Box Cricket',
    price: 799,
    rating: 4.6,
    location: 'Indiranagar, Bengaluru',
    amenities: ['Cafe', 'Drinking Water', 'Wi-Fi'],
    sportType: 'cricket',
    awayDistance: '1.4 km',
  },
  {
    id: 'pitch-c',
    name: 'Pitch C',
    sport: 'Multi-Sport',
    price: 899,
    rating: 4.7,
    location: 'Baner, Pune',
    amenities: ['Shower', 'First Aid', 'Music'],
    sportType: 'multi',
    awayDistance: '3.8 km',
  },
]

export const slotMap = {
  morning: ['06:00 AM', '07:00 AM', '08:00 AM', '09:00 AM'],
  afternoon: ['12:00 PM', '01:00 PM', '02:00 PM', '03:00 PM'],
  evening: ['05:00 PM', '06:00 PM', '07:00 PM', '08:00 PM'],
}

export const periods = Object.keys(slotMap)
export const sports = ['all', 'football', 'cricket', 'multi']
export const convenienceFee = 99
export const storageKey = 'turfbuddy.booking.v1'

export const defaultSlotMeta = {
  availablePercent: 50,
  demand: 'Medium',
  multiplier: 1,
}

export function getMinDate() {
  return new Date().toISOString().slice(0, 10)
}

export function getDefaultBookingState() {
  return {
    selectedTurf: turfs[0].id,
    selectedDate: getMinDate(),
    selectedSlot: '',
    query: '',
    sportFilter: 'all',
    groupSize: '10',
    preferredPeriod: 'any',
    compareMode: false,
    compareTurfId: '',
  }
}

export function getSlotMeta(turf, date, slot) {
  const seed = `${turf.id}-${date}-${slot}`
  const hash = Math.abs(hashCode(seed))
  const availablePercent = (hash % 90) + 10

  if (availablePercent < 35) {
    return {
      availablePercent,
      demand: 'High',
      multiplier: 1.18,
    }
  }

  if (availablePercent < 65) {
    return {
      availablePercent,
      demand: 'Medium',
      multiplier: 1.06,
    }
  }

  return {
    availablePercent,
    demand: 'Low',
    multiplier: 0.96,
  }
}

export function calculateSlotPrice(turf, slotMeta) {
  if (!turf) return 0
  if (!slotMeta) return turf.price
  return Math.round(turf.price * slotMeta.multiplier)
}

export function recommendBestSlot(turf, date) {
  if (!turf || !date) return null

  const allSlots = periods.flatMap((period) =>
    slotMap[period].map((slot) => {
      const meta = getSlotMeta(turf, date, slot)
      const soldOut = meta.availablePercent < 20
      const blocked = soldOut || isPastSlot(date, slot)
      const adjustedPrice = calculateSlotPrice(turf, meta)
      const score = adjustedPrice - meta.availablePercent * 2
      return { slot, meta, blocked, adjustedPrice, score }
    }),
  )

  const candidates = allSlots.filter((item) => !item.blocked)
  if (candidates.length === 0) return null

  return candidates.reduce((best, current) =>
    current.score < best.score ? current : best,
  )
}

export function recommendTopSlots(turf, date, groupSize, preferredPeriod = 'any') {
  if (!turf || !date) return []

  const size = Number(groupSize)
  const teamSize = Number.isFinite(size) && size > 0 ? size : 10
  const capacity = getCapacityForTurf(turf)
  const fitRatio = Math.min(1, teamSize / capacity)

  const ranked = periods
    .filter((period) => preferredPeriod === 'any' || period === preferredPeriod)
    .flatMap((period) =>
      slotMap[period].map((slot) => {
        const meta = getSlotMeta(turf, date, slot)
        const soldOut = meta.availablePercent < 20
        const blocked = soldOut || isPastSlot(date, slot)
        const adjustedPrice = calculateSlotPrice(turf, meta)
        const demandBonus = meta.demand === 'Low' ? 9 : meta.demand === 'Medium' ? 5 : 1
        const fitBonus = Math.round((1 - Math.abs(0.7 - fitRatio)) * 10)
        const score = 100 - adjustedPrice / 20 + meta.availablePercent * 0.7 + demandBonus + fitBonus

        return {
          period,
          slot,
          meta,
          blocked,
          adjustedPrice,
          score,
          reason: buildReason(meta, adjustedPrice, teamSize, capacity),
        }
      }),
    )
    .filter((item) => !item.blocked)
    .sort((a, b) => b.score - a.score)

  return ranked.slice(0, 3)
}

function getCapacityForTurf(turf) {
  if (turf.sportType === 'football') return 10
  if (turf.sportType === 'cricket') return 14
  return 12
}

function buildReason(meta, adjustedPrice, groupSize, capacity) {
  const availabilityText = `${meta.availablePercent}% availability`
  const priceText = `Rs ${adjustedPrice}`
  const fitText = `${groupSize}/${capacity} player fit`
  return `${availabilityText} · ${meta.demand} demand · ${priceText} · ${fitText}`
}

export function hashCode(value) {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i)
    hash |= 0
  }
  return hash
}

export function isPastSlot(date, slot) {
  if (!date || date !== getMinDate()) return false

  const slotMinutes = slotToMinutes(slot)
  const now = new Date()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  return slotMinutes <= nowMinutes
}

export function slotToMinutes(slotLabel) {
  const [time, meridian] = slotLabel.split(' ')
  const [hourLabel, minuteLabel] = time.split(':')
  let hour = Number(hourLabel)
  const minutes = Number(minuteLabel)

  if (meridian === 'PM' && hour !== 12) hour += 12
  if (meridian === 'AM' && hour === 12) hour = 0

  return hour * 60 + minutes
}

export function formatCountdown(totalSeconds) {
  const safe = Math.max(0, totalSeconds)
  const minutes = String(Math.floor(safe / 60)).padStart(2, '0')
  const seconds = String(safe % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}

export function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}
