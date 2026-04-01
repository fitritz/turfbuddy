import dotenv from 'dotenv'

import { connectMongo, closeMongo } from '../mongo.js'
import { SlotTemplate, Venue } from '../models/index.js'
import { slotTemplateSeed, venueSeed } from '../seedData.js'

dotenv.config()

async function upsertMany(model, docs, uniqueField) {
  for (const doc of docs) {
    const query = { [uniqueField]: doc[uniqueField] }
    await model.updateOne(query, { $set: doc }, { upsert: true })
  }
}

async function main() {
  await connectMongo()

  await upsertMany(Venue, venueSeed, 'id')
  await upsertMany(SlotTemplate, slotTemplateSeed, 'slotLabel')

  console.log('Mongo seed completed.')
  await closeMongo()
}

main().catch(async (error) => {
  console.error('Mongo seed failed:', error.message)
  await closeMongo()
  process.exit(1)
})
