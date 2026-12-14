import mongoose, { Schema } from 'mongoose';

interface CounterDoc {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<CounterDoc>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { versionKey: false },
);

export const Counter =
  (mongoose.models.Counter as mongoose.Model<CounterDoc>) ||
  mongoose.model<CounterDoc>('Counter', counterSchema);

export async function getNextSequence(name: string): Promise<number> {
  const updated = await Counter.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  ).lean();
  return updated?.seq ?? 1;
}

export async function ensureMinSequence(name: string, minValue: number): Promise<void> {
  const current = await Counter.findById(name).lean();
  if (!current || current.seq < minValue) {
    await Counter.findByIdAndUpdate(name, { $max: { seq: minValue } }, { upsert: true });
  }
}
