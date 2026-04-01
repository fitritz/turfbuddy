import mongoose from 'mongoose'

let connected = false

export async function connectMongo() {
  if (connected) return

  const uri = process.env.MONGODB_URI
  if (!uri) {
    throw new Error('MONGODB_URI is missing. Add it to your .env file.')
  }

  await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB_NAME || 'turfbuddy',
  })

  connected = true
}

export async function closeMongo() {
  if (!connected) return
  await mongoose.connection.close()
  connected = false
}
