import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'

import { connectMongo } from './mongo.js'
import { Booking, SlotLock, SlotTemplate, Venue, Waitlist } from './models/index.js'

dotenv.config()

const app = express()
const port = Number(process.env.PORT || 4000)
const demoAlwaysAvailable = process.env.DEMO_ALWAYS_AVAILABLE !== 'false'

app.use(cors())
app.use(express.json())

const demandConfig = {
  high: { max: 34, multiplier: 1.18 },
  medium: { max: 64, multiplier: 1.06 },
  low: { max: 100, multiplier: 0.96 },
}

app.get('/api/health', (_, res) => {
  res.json({ ok: true, service: 'turfbuddy-api' })
})

app.get('/api/venues', async (_, res) => {
  try {
    const rows = await Venue.find().sort({ name: 1 }).lean()

    res.json(
      rows.map((row) => ({
        id: row.id,
        name: row.name,
        sport: row.sport,
        sportType: row.sportType,
        price: row.price,
        rating: row.rating,
        location: row.location,
        awayDistance: row.awayDistance,
        amenities: row.amenities,
      })),
    )
  } catch (error) {
    res.status(500).json({ error: 'Failed to load venues', detail: error.message })
  }
})

app.get('/api/slots', async (req, res) => {
  const { venueId, date } = req.query
  if (!venueId || !date) {
    res.status(400).json({ error: 'venueId and date are required' })
    return
  }

  try {
    const venue = await Venue.findOne({ id: venueId }).lean()
    if (!venue) {
      res.status(404).json({ error: 'Venue not found' })
      return
    }

    const templates = await SlotTemplate.find().sort({ sortOrder: 1 }).lean()

    const slots = templates.map((row) => {
      const meta = computeSlotMeta(venueId, date, row.slotLabel)
      return {
        period: row.period,
        slot: row.slotLabel,
        availablePercent: meta.availablePercent,
        demand: meta.demand,
        multiplier: meta.multiplier,
        soldOut: demoAlwaysAvailable ? false : meta.availablePercent < 20,
      }
    })

    res.json(slots)
  } catch (error) {
    res.status(500).json({ error: 'Failed to load slots', detail: error.message })
  }
})

app.post('/api/lock-slot', async (req, res) => {
  const { venueId, date, slot, groupSize } = req.body
  if (!venueId || !date || !slot) {
    res.status(400).json({ error: 'venueId, date and slot are required' })
    return
  }

  try {
    await SlotLock.deleteMany({ expiresAt: { $lt: new Date() } })

    if (demoAlwaysAvailable) {
      await SlotLock.findOneAndUpdate(
        { venueId, bookingDate: date, slotLabel: slot },
        {
          venueId,
          bookingDate: date,
          slotLabel: slot,
          groupSize: Number(groupSize || 10),
          expiresAt: new Date(Date.now() + 180 * 1000),
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      )

      res.json({ ok: true, message: 'Slot locked', expiresInSeconds: 180 })
      return
    }

    const lockCheck = await SlotLock.findOne({
      venueId,
      bookingDate: date,
      slotLabel: slot,
    }).lean()

    if (lockCheck) {
      res.status(409).json({ ok: false, message: 'Slot already locked by another user.' })
      return
    }

    const bookingCheck = await Booking.findOne({
      venueId,
      bookingDate: date,
      slotLabel: slot,
    }).lean()

    if (bookingCheck) {
      res.status(409).json({ ok: false, message: 'Slot already booked.' })
      return
    }

    const failHash = Math.abs(hashCode(`${venueId}-${date}-${slot}-${groupSize || 10}`))
    if (failHash % 7 === 0) {
      res.status(409).json({ ok: false, message: 'High demand. Please try another slot.' })
      return
    }

    await SlotLock.create({
      venueId,
      bookingDate: date,
      slotLabel: slot,
      groupSize: Number(groupSize || 10),
      expiresAt: new Date(Date.now() + 180 * 1000),
    })

    res.json({ ok: true, message: 'Slot locked', expiresInSeconds: 180 })
  } catch (error) {
    res.status(500).json({ error: 'Lock failed', detail: error.message })
  }
})

app.post('/api/bookings', async (req, res) => {
  const { venueId, date, slot, demand, groupSize, totalAmount } = req.body
  if (!venueId || !date || !slot || !totalAmount) {
    res.status(400).json({ error: 'venueId, date, slot and totalAmount are required' })
    return
  }

  try {
    if (!demoAlwaysAvailable) {
      const existingBooking = await Booking.findOne({
        venueId,
        bookingDate: date,
        slotLabel: slot,
      }).lean()

      if (existingBooking) {
        res.status(409).json({ error: 'This slot is already booked.' })
        return
      }
    }

    const booking = await Booking.create({
      venueId,
      bookingDate: date,
      slotLabel: slot,
      demand: demand || 'Medium',
      groupSize: Number(groupSize || 10),
      totalAmount: Number(totalAmount),
    })

    await SlotLock.deleteMany({ venueId, bookingDate: date, slotLabel: slot })

    res.status(201).json({
      ok: true,
      booking: {
        id: booking.id,
        venue_id: booking.venueId,
        booking_date: booking.bookingDate,
        slot_label: booking.slotLabel,
        total_amount: booking.totalAmount,
        created_at: booking.createdAt,
      },
    })
  } catch (error) {
    res.status(500).json({ error: 'Booking failed', detail: error.message })
  }
})

app.post('/api/waitlist', async (req, res) => {
  const { venueId, slot, name, email } = req.body
  if (!venueId || !slot || !email) {
    res.status(400).json({ error: 'venueId, slot and email are required' })
    return
  }

  try {
    await Waitlist.create({
      venueId,
      slotLabel: slot,
      fullName: name || null,
      email,
    })

    const waitlistCount = await Waitlist.countDocuments({ venueId, slotLabel: slot })

    res.status(201).json({
      ok: true,
      message: 'Added to waitlist',
      waitlistCount,
    })
  } catch (error) {
    res.status(500).json({ error: 'Waitlist failed', detail: error.message })
  }
})

connectMongo()
  .then(() => {
    app.listen(port, () => {
      console.log(`API running on http://localhost:${port}`)
    })
  })
  .catch((error) => {
    console.error('Mongo connection failed:', error.message)
    process.exit(1)
  })

function hashCode(value) {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i)
    hash |= 0
  }
  return hash
}

function computeSlotMeta(venueId, date, slot) {
  const seed = `${venueId}-${date}-${slot}`
  const hash = Math.abs(hashCode(seed))
  const availablePercent = (hash % 90) + 10

  if (availablePercent <= demandConfig.high.max) {
    return { availablePercent, demand: 'High', multiplier: demandConfig.high.multiplier }
  }

  if (availablePercent <= demandConfig.medium.max) {
    return {
      availablePercent,
      demand: 'Medium',
      multiplier: demandConfig.medium.multiplier,
    }
  }

  return { availablePercent, demand: 'Low', multiplier: demandConfig.low.multiplier }
}
