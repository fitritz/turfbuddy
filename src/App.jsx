import { useEffect, useMemo, useRef, useState } from 'react'
import {
  calculateSlotPrice,
  capitalize,
  convenienceFee,
  defaultSlotMeta,
  formatCountdown,
  getDefaultBookingState,
  getMinDate,
  getSlotMeta,
  hashCode,
  isPastSlot,
  periods,
  slotMap,
  sports,
  storageKey,
  turfs,
} from './bookingUtils'
import { api } from './api'
import './App.css'

const holdDurationSeconds = 180
const lockDelayMs = 1200

const initialWaitlist = {
  slot: '',
  turfName: '',
  email: '',
  name: '',
  open: false,
  success: '',
}

function App() {
  const savedState = loadSavedState()
  const searchInputRef = useRef(null)

  const [selectedTurf, setSelectedTurf] = useState(savedState.selectedTurf)
  const [selectedDate, setSelectedDate] = useState(savedState.selectedDate)
  const [selectedSlot, setSelectedSlot] = useState(savedState.selectedSlot)
  const [query, setQuery] = useState(savedState.query)
  const [sportFilter, setSportFilter] = useState(savedState.sportFilter)
  const [groupSize, setGroupSize] = useState(savedState.groupSize)
  const [preferredPeriod, setPreferredPeriod] = useState(savedState.preferredPeriod)
  const [compareMode, setCompareMode] = useState(savedState.compareMode)
  const [compareTurfId, setCompareTurfId] = useState(savedState.compareTurfId)

  const [bookingReceipt, setBookingReceipt] = useState(null)
  const [venueData, setVenueData] = useState(turfs)
  const [slotAvailability, setSlotAvailability] = useState([])
  const [holdExpiresAt, setHoldExpiresAt] = useState(null)
  const [clockMs, setClockMs] = useState(Date.now())
  const [holdNotice, setHoldNotice] = useState('')
  const [lockState, setLockState] = useState({ status: 'idle', slot: '', message: '' })
  const [waitlist, setWaitlist] = useState(initialWaitlist)
  const [isLoadingVenues, setIsLoadingVenues] = useState(false)
  const [isLoadingSlots, setIsLoadingSlots] = useState(false)
  const [shareNotice, setShareNotice] = useState('')

  const filteredTurfs = useMemo(() => {
    const needle = query.toLowerCase().trim()
    if (!needle) return venueData
    return venueData.filter((turf) => {
      return (
        turf.name.toLowerCase().includes(needle) ||
        turf.sport.toLowerCase().includes(needle) ||
        turf.location.toLowerCase().includes(needle)
      )
    })
  }, [query, venueData])

  useEffect(() => {
    let disposed = false

    async function loadVenues() {
      try {
        const venues = await api.getVenues()
        if (!disposed && Array.isArray(venues) && venues.length > 0) {
          setVenueData(venues)
        }
      } catch {
        // Keep local fallback venues when API is unreachable.
      }
    }

    loadVenues()

    return () => {
      disposed = true
    }
  }, [])

  const visibleTurfs = useMemo(() => {
    if (sportFilter === 'all') return filteredTurfs
    return filteredTurfs.filter((turf) => turf.sportType === sportFilter)
  }, [filteredTurfs, sportFilter])

  useEffect(() => {
    if (visibleTurfs.length === 0) return

    const stillVisible = visibleTurfs.some((turf) => turf.id === selectedTurf)
    if (!stillVisible) {
      setSelectedTurf(visibleTurfs[0].id)
      setSelectedSlot('')
    }
  }, [visibleTurfs, selectedTurf])

  useEffect(() => {
    const payload = {
      selectedTurf,
      selectedDate,
      selectedSlot,
      query,
      sportFilter,
      groupSize,
      preferredPeriod,
      compareMode,
      compareTurfId,
    }
    window.localStorage.setItem(storageKey, JSON.stringify(payload))
  }, [
    selectedTurf,
    selectedDate,
    selectedSlot,
    query,
    sportFilter,
    groupSize,
    preferredPeriod,
    compareMode,
    compareTurfId,
  ])

  useEffect(() => {
    setIsLoadingVenues(true)
    const timer = window.setTimeout(() => setIsLoadingVenues(false), 350)
    return () => window.clearTimeout(timer)
  }, [query, sportFilter])

  useEffect(() => {
    setIsLoadingSlots(true)
    const timer = window.setTimeout(() => setIsLoadingSlots(false), 400)
    return () => window.clearTimeout(timer)
  }, [selectedDate, selectedTurf, preferredPeriod])

  const valueTurfId = useMemo(() => {
    if (visibleTurfs.length === 0) return null
    return visibleTurfs.reduce((best, turf) =>
      turf.price < best.price ? turf : best,
    ).id
  }, [visibleTurfs])

  const activeTurf =
    visibleTurfs.find((turf) => turf.id === selectedTurf) ?? visibleTurfs[0]

  const compareTurf =
    visibleTurfs.find((turf) => turf.id === compareTurfId && turf.id !== selectedTurf) ??
    null

  useEffect(() => {
    let disposed = false

    async function loadSlots() {
      if (!activeTurf || !selectedDate) {
        setSlotAvailability([])
        return
      }

      try {
        const slots = await api.getSlots(activeTurf.id, selectedDate)
        if (!disposed && Array.isArray(slots)) {
          setSlotAvailability(slots)
        }
      } catch {
        if (!disposed) {
          setSlotAvailability([])
        }
      }
    }

    loadSlots()
    return () => {
      disposed = true
    }
  }, [activeTurf?.id, selectedDate])

  const holdSecondsRemaining = holdExpiresAt
    ? Math.max(0, Math.ceil((holdExpiresAt - clockMs) / 1000))
    : 0

  const bookingDisabled =
    !activeTurf ||
    !selectedDate ||
    !selectedSlot ||
    lockState.status === 'locking'

  const selectedSlotMeta = useMemo(() => {
    if (!activeTurf || !selectedSlot) return null

    const fromApi = slotAvailability.find((row) => row.slot === selectedSlot)
    if (fromApi) {
      return {
        availablePercent: fromApi.availablePercent,
        demand: fromApi.demand,
        multiplier: fromApi.multiplier,
      }
    }

    return getSlotMeta(activeTurf, selectedDate, selectedSlot)
  }, [activeTurf, selectedDate, selectedSlot, slotAvailability])

  const slotPrice = calculateSlotPrice(activeTurf, selectedSlotMeta)
  const totalAmount = activeTurf ? slotPrice + convenienceFee : 0
  const completion = [activeTurf, selectedDate, selectedSlot].filter(Boolean).length

  const allSlotRows = useMemo(() => {
    if (!activeTurf) return []

    const apiMap = new Map(slotAvailability.map((row) => [row.slot, row]))

    return periods.flatMap((period) =>
      slotMap[period].map((slot) => {
        const fromApi = apiMap.get(slot)
        const meta = fromApi
          ? {
              availablePercent: fromApi.availablePercent,
              demand: fromApi.demand,
              multiplier: fromApi.multiplier,
            }
          : getSlotMeta(activeTurf, selectedDate, slot)
        const soldOut = fromApi ? fromApi.soldOut : meta.availablePercent < 20
        const pastSlot = isPastSlot(selectedDate, slot)
        return {
          period,
          slot,
          meta,
          soldOut,
          pastSlot,
          selectable: !soldOut && !pastSlot,
          adjustedPrice: calculateSlotPrice(activeTurf, meta),
        }
      }),
    )
  }, [activeTurf, selectedDate, slotAvailability])

  const teamMatchSlots = useMemo(() => {
    if (!allSlotRows.length) return []
    const preferred = preferredPeriod === 'any'
      ? allSlotRows
      : allSlotRows.filter((row) => row.period === preferredPeriod)

    const ranked = preferred
      .filter((row) => row.selectable)
      .map((row) => {
        const score =
          100 - row.adjustedPrice / 20 + row.meta.availablePercent * 0.7 +
          (row.meta.demand === 'Low' ? 9 : row.meta.demand === 'Medium' ? 5 : 1)
        return {
          ...row,
          score,
          reason: `${row.meta.availablePercent}% availability - ${row.meta.demand} demand - Rs ${row.adjustedPrice}`,
        }
      })
      .sort((a, b) => b.score - a.score)

    return ranked.slice(0, 3)
  }, [allSlotRows, preferredPeriod])

  const recommendation = teamMatchSlots[0] ?? null

  const analytics = useMemo(() => {
    if (!allSlotRows.length) {
      return {
        avgAvailability: 0,
        trend: 'Flat',
        eta: '45-60 sec',
        bestWindow: 'Any',
      }
    }

    const avgAvailability = Math.round(
      allSlotRows.reduce((sum, row) => sum + row.meta.availablePercent, 0) /
        allSlotRows.length,
    )

    const trend = avgAvailability > 65 ? 'Rising' : avgAvailability < 45 ? 'Tight' : 'Stable'
    const eta = completion === 3 ? 'Under 30 sec' : completion === 2 ? '30-45 sec' : '45-60 sec'
    const bestWindow = recommendation ? capitalize(recommendation.period) : 'Any'

    return {
      avgAvailability,
      trend,
      eta,
      bestWindow,
    }
  }, [allSlotRows, completion, recommendation])

  const shareUrl = useMemo(() => {
    const params = new URLSearchParams()
    params.set('turf', selectedTurf)
    params.set('date', selectedDate)
    if (selectedSlot) params.set('slot', selectedSlot)
    params.set('group', groupSize)
    params.set('window', preferredPeriod)
    if (query) params.set('query', query)
    if (sportFilter !== 'all') params.set('sport', sportFilter)

    return `${window.location.origin}${window.location.pathname}?${params.toString()}`
  }, [selectedTurf, selectedDate, selectedSlot, groupSize, preferredPeriod, query, sportFilter])

  useEffect(() => {
    const queryString = shareUrl.split('?')[1] || ''
    window.history.replaceState({}, '', `${window.location.pathname}?${queryString}`)
  }, [shareUrl])

  useEffect(() => {
    if (!selectedSlot) {
      setHoldExpiresAt(null)
      return
    }

    setHoldExpiresAt(Date.now() + holdDurationSeconds * 1000)
    setHoldNotice('')
  }, [selectedSlot])

  useEffect(() => {
    if (!holdExpiresAt) return undefined

    const intervalId = window.setInterval(() => {
      setClockMs(Date.now())
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [holdExpiresAt])

  useEffect(() => {
    if (!holdExpiresAt) return
    if (clockMs < holdExpiresAt) return

    setHoldExpiresAt(null)
    setLockState({ status: 'idle', slot: '', message: '' })
    setHoldNotice('Session timer ended. You can still continue booking.')
  }, [clockMs, holdExpiresAt])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === '/' && !isTypingField(event.target)) {
        event.preventDefault()
        searchInputRef.current?.focus()
      }

      if ((event.key === 'ArrowRight' || event.key === 'ArrowLeft') && !isTypingField(event.target)) {
        const pool = allSlotRows.filter((row) => row.selectable)
        if (!pool.length || lockState.status === 'locking') return

        event.preventDefault()
        const currentIndex = pool.findIndex((row) => row.slot === selectedSlot)
        const delta = event.key === 'ArrowRight' ? 1 : -1
        const targetIndex = currentIndex === -1 ? 0 : (currentIndex + delta + pool.length) % pool.length
        runSlotLock(pool[targetIndex])
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [allSlotRows, selectedSlot, lockState.status])

  const handleSearchChange = (event) => {
    setQuery(event.target.value)
  }

  const setQuickDate = (kind) => {
    const base = new Date()
    if (kind === 'tomorrow') {
      base.setDate(base.getDate() + 1)
    }
    if (kind === 'weekend') {
      const day = base.getDay()
      const shift = day === 6 ? 0 : (6 - day + 7) % 7
      base.setDate(base.getDate() + shift)
    }

    setSelectedDate(base.toISOString().slice(0, 10))
    setSelectedSlot('')
    setHoldNotice('')
  }

  const runSlotLock = async (slotRow) => {
    if (!slotRow || lockState.status === 'locking') return
    if (!activeTurf || !selectedDate) {
      setHoldNotice('Select venue and date before locking a slot.')
      return
    }
    if (slotRow.soldOut) {
      openWaitlist(slotRow.slot)
      return
    }
    if (slotRow.pastSlot) return

    setLockState({ status: 'locking', slot: slotRow.slot, message: 'Locking slot...' })
    setHoldNotice('')

    window.setTimeout(async () => {
      try {
        await api.lockSlot({
          venueId: activeTurf.id,
          date: selectedDate,
          slot: slotRow.slot,
          groupSize,
        })

        setSelectedSlot(slotRow.slot)
        setLockState({ status: 'locked', slot: slotRow.slot, message: 'Slot locked successfully.' })
      } catch (error) {
        setSelectedSlot('')
        setLockState({
          status: 'failed',
          slot: slotRow.slot,
          message: error.message || 'Lock failed due to high demand. Pick another slot.',
        })
      }
    }, lockDelayMs)
  }

  const applyRecommendation = () => {
    if (!recommendation) return
    runSlotLock(recommendation)
  }

  const handleBookNow = async () => {
    if (bookingDisabled) return

    const demandTag = selectedSlotMeta ? selectedSlotMeta.demand : 'Normal'
    try {
      const result = await api.createBooking({
        venueId: activeTurf.id,
        date: selectedDate,
        slot: selectedSlot,
        demand: demandTag,
        groupSize,
        totalAmount,
      })

      const bookingId = result?.booking?.id
      setBookingReceipt({
        venue: activeTurf.name,
        sport: activeTurf.sport,
        date: selectedDate,
        slot: selectedSlot,
        demand: demandTag,
        total: totalAmount,
        groupSize,
        id: bookingId ? `TB-${bookingId.slice(0, 8).toUpperCase()}` : `TB-${Math.abs(hashCode(`${activeTurf.id}-${selectedDate}-${selectedSlot}`))}`,
      })
    } catch (error) {
      setHoldNotice(`Booking failed: ${error.message}`)
    }
  }

  const extendHold = () => {
    if (!holdExpiresAt) return
    setHoldExpiresAt((current) => current + 60 * 1000)
  }

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setShareNotice('Share link copied')
    } catch {
      setShareNotice('Copy failed. Copy directly from browser URL.')
    }

    window.setTimeout(() => setShareNotice(''), 1800)
  }

  const openWaitlist = (slot) => {
    setWaitlist({
      slot,
      turfName: activeTurf?.name || '',
      email: '',
      name: '',
      open: true,
      success: '',
    })
  }

  const submitWaitlist = async (event) => {
    event.preventDefault()
    if (!waitlist.email.trim()) return

    try {
      const result = await api.joinWaitlist({
        venueId: activeTurf.id,
        slot: waitlist.slot,
        name: waitlist.name,
        email: waitlist.email,
      })

      setWaitlist((current) => ({
        ...current,
        open: false,
        success: `You are on the waitlist for ${current.slot} at ${current.turfName}. Position: ${result.waitlistCount}.`,
      }))
    } catch (error) {
      setWaitlist((current) => ({
        ...current,
        success: `Waitlist failed: ${error.message}`,
      }))
    }
  }

  if (bookingReceipt) {
    return (
      <main className="page">
        <section className="hero success-hero">
          <p className="eyebrow">Booking Confirmed</p>
          <h1>Your Turf Is Locked</h1>
          <p className="subtext">
            Ref {bookingReceipt.id} - {bookingReceipt.venue} - {bookingReceipt.slot}
          </p>
        </section>

        <section className="panel success-card" aria-live="polite">
          <h2>Confirmation Details</h2>
          <p className="summary-row">
            <span>Venue</span>
            <strong>{bookingReceipt.venue}</strong>
          </p>
          <p className="summary-row">
            <span>Sport</span>
            <strong>{bookingReceipt.sport}</strong>
          </p>
          <p className="summary-row">
            <span>Date</span>
            <strong>{bookingReceipt.date}</strong>
          </p>
          <p className="summary-row">
            <span>Time</span>
            <strong>{bookingReceipt.slot}</strong>
          </p>
          <p className="summary-row">
            <span>Demand</span>
            <strong>{bookingReceipt.demand}</strong>
          </p>
          <p className="summary-row">
            <span>Players</span>
            <strong>{bookingReceipt.groupSize}</strong>
          </p>
          <p className="summary-total">
            <span>Paid</span>
            <strong>Rs {bookingReceipt.total}</strong>
          </p>
          <div className="success-actions">
            <button type="button" className="secondary-btn" onClick={() => setBookingReceipt(null)}>
              Edit Booking
            </button>
            <button
              type="button"
              className="book-btn"
              onClick={() => {
                setBookingReceipt(null)
                setSelectedSlot('')
              }}
            >
              Book Another Slot
            </button>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="page">
      <section className="hero">
        <p className="eyebrow">Smart Booking System</p>
        <h1>Book Your Turf In 30 Seconds</h1>
        <p className="subtext">
          Compare nearby venues, pick a slot, and lock your game instantly.
        </p>
        <div className="progress-track" aria-label="Booking completion progress">
          <span style={{ width: `${(completion / 3) * 100}%` }} />
        </div>
        <p className="progress-text">Setup progress: {completion}/3 completed</p>
      </section>

      <section className="booking-layout">
        <div className="panel card-panel">
          <div className="panel-head">
            <h2>Select Venue</h2>
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={handleSearchChange}
              placeholder="Search by sport or location"
              aria-label="Search turfs"
            />
          </div>

          <label htmlFor="group-size">Group Size</label>
          <input
            id="group-size"
            className="group-input"
            type="number"
            min="2"
            max="14"
            value={groupSize}
            onChange={(event) => setGroupSize(event.target.value)}
          />

          <label htmlFor="preferred-period">Preferred Time Window</label>
          <select
            id="preferred-period"
            className="group-input"
            value={preferredPeriod}
            onChange={(event) => setPreferredPeriod(event.target.value)}
          >
            <option value="any">Any time</option>
            <option value="morning">Morning</option>
            <option value="afternoon">Afternoon</option>
            <option value="evening">Evening</option>
          </select>
          <p className="helper-text shortcuts">
            Shortcut: press / to focus search, use Left/Right arrows to move slots.
          </p>

          <div className="chip-row">
            {sports.map((sport) => {
              const selected = sportFilter === sport
              return (
                <button
                  key={sport}
                  type="button"
                  className={`filter-chip ${selected ? 'selected' : ''}`}
                  onClick={() => setSportFilter(sport)}
                >
                  {capitalize(sport)}
                </button>
              )
            })}
          </div>

          <div className="turf-list">
            {isLoadingVenues
              ? Array.from({ length: 3 }).map((_, index) => (
                  <div key={`skeleton-${index}`} className="turf-skeleton" />
                ))
              : visibleTurfs.map((turf) => {
                  const isActive = turf.id === selectedTurf
                  const isBestValue = turf.id === valueTurfId

                  return (
                    <button
                      key={turf.id}
                      type="button"
                      className={`turf-card ${isActive ? 'active' : ''}`}
                      onClick={() => setSelectedTurf(turf.id)}
                    >
                      {isBestValue && <span className="value-tag">Best Value</span>}
                      <div className="card-top">
                        <p>{turf.name}</p>
                        <span>Rating {turf.rating}</span>
                      </div>
                      <p className="meta">{turf.sport}</p>
                      <p className="meta">{turf.location}</p>
                      <p className="meta">{turf.awayDistance} away</p>
                      <p className="price">Rs {turf.price} / hr</p>
                    </button>
                  )
                })}

            {!isLoadingVenues && visibleTurfs.length === 0 && (
              <p className="empty-state">No venues found. Try another search term.</p>
            )}
          </div>
        </div>

        <div className="panel">
          <h2>Choose Date and Slot</h2>

          <label htmlFor="booking-date">Date</label>
          <input
            id="booking-date"
            className="date-picker"
            type="date"
            min={getMinDate()}
            value={selectedDate}
            onChange={(event) => setSelectedDate(event.target.value)}
          />

          <div className="quick-picks">
            <button type="button" onClick={() => setQuickDate('today')}>Today</button>
            <button type="button" onClick={() => setQuickDate('tomorrow')}>Tomorrow</button>
            <button type="button" onClick={() => setQuickDate('weekend')}>This Weekend</button>
          </div>

          {recommendation ? (
            <div className="recommendation" role="status" aria-live="polite">
              <p>
                Recommended: <strong>{recommendation.slot}</strong> - Rs {recommendation.adjustedPrice} - {recommendation.meta.availablePercent}% left
              </p>
              <button type="button" onClick={applyRecommendation}>Use Recommendation</button>
            </div>
          ) : (
            <p className="helper-text">No recommendation available for this date.</p>
          )}

          {holdNotice && <p className="hold-notice">{holdNotice}</p>}
          {lockState.status === 'locking' && <p className="lock-state locking">{lockState.message}</p>}
          {lockState.status === 'locked' && <p className="lock-state success">{lockState.message}</p>}
          {lockState.status === 'failed' && (
            <div className="lock-state failed">
              <p>{lockState.message}</p>
              <div className="fallback-list">
                {teamMatchSlots.slice(0, 3).map((slotItem) => (
                  <button type="button" key={slotItem.slot} onClick={() => runSlotLock(slotItem)}>
                    Try {slotItem.slot}
                  </button>
                ))}
              </div>
            </div>
          )}

          {waitlist.success && <p className="lock-state success">{waitlist.success}</p>}

          {waitlist.open && (
            <form className="waitlist" onSubmit={submitWaitlist}>
              <h3>Sold Out Slot Waitlist</h3>
              <p>
                {waitlist.slot} at {waitlist.turfName}
              </p>
              <input
                type="text"
                placeholder="Your name"
                value={waitlist.name}
                onChange={(event) =>
                  setWaitlist((current) => ({ ...current, name: event.target.value }))
                }
              />
              <input
                type="email"
                placeholder="Email for notification"
                required
                value={waitlist.email}
                onChange={(event) =>
                  setWaitlist((current) => ({ ...current, email: event.target.value }))
                }
              />
              <div className="waitlist-actions">
                <button
                  className="secondary-btn"
                  type="button"
                  onClick={() => setWaitlist(initialWaitlist)}
                >
                  Cancel
                </button>
                <button className="book-btn" type="submit">
                  Join Waitlist
                </button>
              </div>
            </form>
          )}

          <div className="team-match" aria-live="polite">
            <h3>Team Availability Match</h3>
            <p className="helper-text">
              Top 3 slot options for {groupSize || 10} players ({capitalize(preferredPeriod)} window)
            </p>
            {teamMatchSlots.length > 0 ? (
              <div className="team-match-list">
                {teamMatchSlots.map((item, index) => (
                  <button
                    key={item.slot}
                    type="button"
                    className="team-match-card"
                    onClick={() => runSlotLock(item)}
                  >
                    <p>
                      #{index + 1} {item.slot} - Rs {item.adjustedPrice}
                    </p>
                    <small>{item.reason}</small>
                  </button>
                ))}
              </div>
            ) : (
              <p className="helper-text">No matching slots found for the selected window.</p>
            )}
          </div>

          <div className="slot-groups">
            {isLoadingSlots
              ? periods.map((period) => (
                  <div key={period} className="slot-group">
                    <h3>{capitalize(period)}</h3>
                    <div className="slot-grid">
                      {Array.from({ length: 4 }).map((_, index) => (
                        <div key={`${period}-${index}`} className="slot-skeleton" />
                      ))}
                    </div>
                  </div>
                ))
              : periods.map((period) => (
                  <div key={period} className="slot-group">
                    <h3>{capitalize(period)}</h3>
                    <div className="slot-grid">
                      {slotMap[period].map((slot) => {
                        const slotMeta = activeTurf
                          ? getSlotMeta(activeTurf, selectedDate, slot)
                          : defaultSlotMeta
                        const isSelected = selectedSlot === slot
                        const soldOut = slotMeta.availablePercent < 20
                        const pastSlot = isPastSlot(selectedDate, slot)

                        return (
                          <button
                            key={slot}
                            type="button"
                            className={`slot-chip ${isSelected ? 'selected' : ''}`}
                            disabled={lockState.status === 'locking'}
                            onClick={() =>
                              runSlotLock({
                                slot,
                                period,
                                meta: slotMeta,
                                soldOut,
                                pastSlot,
                                adjustedPrice: calculateSlotPrice(activeTurf, slotMeta),
                              })
                            }
                          >
                            <span>{slot}</span>
                            <small>
                              {pastSlot
                                ? 'Time passed'
                                : soldOut
                                  ? 'Sold out - Join waitlist'
                                  : `${slotMeta.availablePercent}% left - ${slotMeta.demand}`}
                            </small>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
          </div>
        </div>

        <aside className="panel summary-panel">
          <h2>Booking Summary</h2>
          {activeTurf ? (
            <>
              <p className="summary-title">{activeTurf.name}</p>
              <p className="summary-row">
                <span>Sport</span>
                <strong>{activeTurf.sport}</strong>
              </p>
              <p className="summary-row">
                <span>Date</span>
                <strong>{selectedDate || 'Select date'}</strong>
              </p>
              <p className="summary-row">
                <span>Slot</span>
                <strong>{selectedSlot || 'Select slot'}</strong>
              </p>
              {selectedSlot && holdSecondsRemaining > 0 && (
                <div className="hold-banner" role="status" aria-live="polite">
                  <p>
                    Slot hold active: <strong>{formatCountdown(holdSecondsRemaining)}</strong>
                  </p>
                  <button type="button" className="secondary-btn" onClick={extendHold}>
                    +1 min
                  </button>
                </div>
              )}
              <p className="summary-row">
                <span>Base Fare</span>
                <strong>Rs {slotPrice}</strong>
              </p>
              <p className="summary-row">
                <span>Convenience Fee</span>
                <strong>Rs {convenienceFee}</strong>
              </p>
              {selectedSlotMeta && (
                <p className="summary-row demand-row">
                  <span>Demand Meter</span>
                  <strong>{selectedSlotMeta.demand}</strong>
                </p>
              )}
              <p className="summary-total">
                <span>Total</span>
                <strong>Rs {totalAmount}</strong>
              </p>
              <div className="amenities">
                {activeTurf.amenities.map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
              <p className="policy">Free cancellation up to 60 mins before kickoff.</p>

              <div className="analytics">
                <h3>Booking Analytics</h3>
                <p className="summary-row">
                  <span>Avg Availability</span>
                  <strong>{analytics.avgAvailability}%</strong>
                </p>
                <p className="summary-row">
                  <span>Availability Trend</span>
                  <strong>{analytics.trend}</strong>
                </p>
                <p className="summary-row">
                  <span>Estimated Completion</span>
                  <strong>{analytics.eta}</strong>
                </p>
                <p className="summary-row">
                  <span>Best Booking Window</span>
                  <strong>{analytics.bestWindow}</strong>
                </p>
              </div>

              <div className="share-strip">
                <button type="button" className="secondary-btn" onClick={copyShareLink}>
                  Copy Plan Link
                </button>
                {shareNotice && <span>{shareNotice}</span>}
              </div>

              <div className="a11y-proof">
                <h3>Accessibility Checks</h3>
                <p>Keyboard navigation enabled for search, filter chips, slots, and actions.</p>
                <p>Dynamic status updates announce lock, waitlist, and hold states.</p>
              </div>
            </>
          ) : (
            <p className="empty-state">Select a venue to see details.</p>
          )}

          <button type="button" className="book-btn" disabled={bookingDisabled} onClick={handleBookNow}>
            Confirm Booking
          </button>

          <div className="compare-toggle">
            <label>
              <input
                type="checkbox"
                checked={compareMode}
                onChange={(event) => setCompareMode(event.target.checked)}
              />
              Compare venues side by side
            </label>
          </div>

          {compareMode && (
            <div className="compare-panel">
              <h3>Compare Mode</h3>
              <select
                className="group-input"
                value={compareTurfId}
                onChange={(event) => setCompareTurfId(event.target.value)}
              >
                <option value="">Select second venue</option>
                {visibleTurfs
                  .filter((turf) => turf.id !== selectedTurf)
                  .map((turf) => (
                    <option key={turf.id} value={turf.id}>
                      {turf.name}
                    </option>
                  ))}
              </select>

              {compareTurf && (
                <div className="compare-grid">
                  <div>
                    <h4>{activeTurf.name}</h4>
                    <p>Rs {activeTurf.price}/hr</p>
                    <p>{activeTurf.awayDistance}</p>
                    <p>Rating {activeTurf.rating}</p>
                  </div>
                  <div>
                    <h4>{compareTurf.name}</h4>
                    <p>Rs {compareTurf.price}/hr</p>
                    <p>{compareTurf.awayDistance}</p>
                    <p>Rating {compareTurf.rating}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </section>
    </main>
  )
}

function loadSavedState() {
  const defaults = getDefaultBookingState()

  try {
    const raw = window.localStorage.getItem(storageKey)
    const parsed = raw ? JSON.parse(raw) : {}
    const params = new URLSearchParams(window.location.search)

    return {
      ...defaults,
      ...parsed,
      selectedTurf: params.get('turf') || parsed.selectedTurf || defaults.selectedTurf,
      selectedDate: params.get('date') || parsed.selectedDate || defaults.selectedDate,
      selectedSlot: params.get('slot') || parsed.selectedSlot || defaults.selectedSlot,
      groupSize: params.get('group') || parsed.groupSize || defaults.groupSize,
      preferredPeriod: params.get('window') || parsed.preferredPeriod || defaults.preferredPeriod,
      query: params.get('query') || parsed.query || defaults.query,
      sportFilter: params.get('sport') || parsed.sportFilter || defaults.sportFilter,
      compareMode: parsed.compareMode || false,
      compareTurfId: parsed.compareTurfId || '',
    }
  } catch {
    return {
      ...defaults,
      compareMode: false,
      compareTurfId: '',
    }
  }
}

function isTypingField(target) {
  if (!(target instanceof HTMLElement)) return false

  const tag = target.tagName.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable
}

export default App
