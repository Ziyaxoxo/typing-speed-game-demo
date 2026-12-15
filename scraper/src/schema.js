import { z } from 'zod';

export const BookSchema = z.object({
  title: z.string().min(1),
  product_url: z.string().url().startsWith('https://'),
  price_text: z.string().min(1),
  price_gbp: z.number().finite().nonnegative(),
  availability_text: z.string().min(1),
  rating_text: z.string().min(1),
  description: z.string().nullable(),
  source_page: z.string().url().startsWith('https://'),
  fetched_at: z.string().datetime({ offset: true })
});

export function normalizePrice(priceText) {
  const match = String(priceText).replace(/,/g, '').match(/£\s*(\d+(?:\.\d{1,2})?)/);
  if (!match) throw new Error(`Could not parse GBP price: ${priceText}`);
  return Number(match[1]);
}

export function validateBook(raw) {
  const candidate = {
    ...raw,
    price_gbp: normalizePrice(raw.price_text)
  };
  return BookSchema.safeParse(candidate);
}
