import { z } from 'zod'
import { styleIds } from '@/domain/cardStyles'
import { categories, type CategoryId } from '@/domain/categories'
import { themeIds, walletId } from '@/domain/models'
import { maxAmountCents } from '@/domain/money'
import { maxMonths, validMonth } from '@/domain/series'

const id = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/)
const label = z
  .string()
  .max(60)
  .refine((text) => text.trim().length > 0)
const cents = z.int().min(0).max(maxAmountCents)
const amountCents = cents.positive()
const month = z.string().refine(validMonth)
const day = z.iso.date().refine((value) => validMonth(value.slice(0, 7)))
const categoryId = z.enum(Object.keys(categories) as CategoryId[])
const method = z.enum(['pix', 'cash']).optional()
const count = z.int().min(1).max(maxMonths)

const card = z.strictObject({
  id: id.refine((value) => value !== walletId),
  name: label.max(22).refine((name) => name.replace(/\D/g, '').length < 7),
  styleId: z.enum(styleIds),
  openingCents: cents,
})

const plan = z.strictObject({
  id,
  name: z.string().max(32),
  targetCents: amountCents,
  billsCents: z.int().nonnegative(),
})

const series = {
  id,
  description: label,
  categoryId,
  accountId: id,
  firstDue: day,
  count,
  activeCount: count,
}

const movement = {
  id,
  date: day,
  description: label,
  accountId: id,
  amountCents,
}

const transaction = z.union([
  z.strictObject({ ...movement, destinationId: id }),
  z.strictObject({ ...movement, categoryId, method, billPlanId: id.optional() }),
  z
    .strictObject({
      ...movement,
      id: z.string().regex(/^[A-Za-z0-9_:-]{1,100}$/),
      categoryId,
      method,
      installment: count,
      debitId: id.optional(),
      recurringIncomeId: id.optional(),
    })
    .refine((item) => Boolean(item.debitId) !== Boolean(item.recurringIncomeId)),
])

export const backupSchema = z.strictObject({
  app: z.literal('memimei'),
  version: z.literal(1),
  exportedAt: z.iso.datetime(),
  profile: z.strictObject({
    id,
    name: label.max(28),
    themeId: z.enum(themeIds),
    openingCents: cents,
    cards: z.array(card),
    transactions: z.array(transaction),
    plans: z.record(month, plan),
    monthlyIncomes: z.record(month, cents),
    debits: z.array(z.strictObject({ ...series, totalCents: amountCents })),
    recurringIncomes: z.array(z.strictObject({ ...series, amountCents, method })),
  }),
})
