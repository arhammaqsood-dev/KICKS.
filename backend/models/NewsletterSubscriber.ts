import mongoose, { Schema } from 'mongoose';

export interface NewsletterSubscriberDoc {
  email: string;
  agreedMarketing: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const newsletterSubscriberSchema = new Schema<NewsletterSubscriberDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    agreedMarketing: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

export const NewsletterSubscriber =
  (mongoose.models.NewsletterSubscriber as mongoose.Model<NewsletterSubscriberDoc>) ||
  mongoose.model<NewsletterSubscriberDoc>('NewsletterSubscriber', newsletterSubscriberSchema);
