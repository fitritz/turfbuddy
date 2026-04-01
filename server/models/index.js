import mongoose from 'mongoose'

const venueSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    sport: { type: String, required: true },
    sportType: { type: String, required: true },
    price: { type: Number, required: true },
    rating: { type: Number, required: true },
    location: { type: String, required: true },
    awayDistance: { type: String, required: true },
    amenities: { type: [String], default: [] },
  },
  { timestamps: true },
)

const slotTemplateSchema = new mongoose.Schema(
  {
    period: { type: String, required: true },
    slotLabel: { type: String, required: true, unique: true },
    sortOrder: { type: Number, required: true },
  },
  { timestamps: true },
)

const slotLockSchema = new mongoose.Schema(
  {
    venueId: { type: String, required: true, index: true },
    bookingDate: { type: String, required: true, index: true },
    slotLabel: { type: String, required: true, index: true },
    groupSize: { type: Number, required: true },
    expiresAt: { type: Date, required: true, index: true },
  },
  { timestamps: true },
)
slotLockSchema.index({ venueId: 1, bookingDate: 1, slotLabel: 1 }, { unique: true })

const bookingSchema = new mongoose.Schema(
  {
    venueId: { type: String, required: true, index: true },
    bookingDate: { type: String, required: true, index: true },
    slotLabel: { type: String, required: true, index: true },
    demand: { type: String, required: true },
    groupSize: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
  },
  { timestamps: true },
)

const waitlistSchema = new mongoose.Schema(
  {
    venueId: { type: String, required: true, index: true },
    slotLabel: { type: String, required: true, index: true },
    fullName: { type: String },
    email: { type: String, required: true },
  },
  { timestamps: true },
)

export const Venue = mongoose.models.Venue || mongoose.model('Venue', venueSchema)
export const SlotTemplate =
  mongoose.models.SlotTemplate || mongoose.model('SlotTemplate', slotTemplateSchema)
export const SlotLock = mongoose.models.SlotLock || mongoose.model('SlotLock', slotLockSchema)
export const Booking = mongoose.models.Booking || mongoose.model('Booking', bookingSchema)
export const Waitlist = mongoose.models.Waitlist || mongoose.model('Waitlist', waitlistSchema)
