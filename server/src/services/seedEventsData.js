import { eventDemoData } from '../data/eventDemoData.js';

function eventDate(dayOffset, hour, minutes = 0) {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minutes, 0, 0);
  return date;
}

export async function seedEventsData(models, { createdBy = null } = {}) {
  const { Event } = models;
  let inserted = 0;
  let updated = 0;
  for (const definition of eventDemoData) {
    const startsAt = eventDate(definition.dayOffset, definition.hour);
    const endsAt = new Date(startsAt.getTime() + definition.durationHours * 60 * 60 * 1000);
    const { dayOffset, hour, durationHours, ...fields } = definition;
    const existing = await Event.findOne({ seedKey: definition.seedKey }).select('_id').lean();
    await Event.findOneAndUpdate(
      { seedKey: definition.seedKey },
      { $set: { ...fields, startsAt, endsAt, status: 'published', createdBy } },
      { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
    );
    if (existing) updated += 1; else inserted += 1;
  }
  return { data: { inserted, updated, total: eventDemoData.length } };
}
