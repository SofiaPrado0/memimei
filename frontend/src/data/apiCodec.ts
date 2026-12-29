import { categories, type CategoryId } from '@/domain/categories'
import type { CardStyleId } from '@/domain/cardStyles'
import { isAutomatic } from '@/domain/series'
import {
  emptyLedger,
  walletId,
  type Card,
  type Debit,
  type Profile,
  type RecurringIncome,
  type SavingsPlan,
  type ThemeId,
  type Transaction,
} from '@/domain/models'

const themes: Record<ThemeId, string> = {
  kitty: 'hello_kitty',
  snoopy: 'snoopy',
  happy: 'happy',
  spider: 'homem_aranha',
  talitah: 'talitah_sampaio',
}

const styles: Record<CardStyleId, string> = {
  purple: 'roxinho',
  graphite: 'grafite',
  orange: 'laranja',
  blue: 'azul',
  red: 'vermelho',
  green: 'verde',
  pink: 'rosa',
  silver: 'prata',
  navy: 'marinho',
  yellow: 'amarelo',
  gold: 'dourado',
  wine: 'vinho',
  aurora: 'aurora',
  lavender: 'lavanda',
  turquoise: 'turquesa',
  garden: 'jardim',
  black: 'preto',
  white: 'branco',
}

const categoryCodes: Record<CategoryId, string> = {
  food: 'alimentacao',
  market: 'mercado',
  ride: 'transporte',
  fun: 'lazer',
  shopping: 'compras',
  home: 'moradia',
  care: 'saude',
  study: 'estudos',
  other: 'outras_saidas',
  salary: 'salario',
  freelance: 'freelance',
  sales: 'vendas',
  refund: 'reembolso',
  benefits: 'beneficios',
  returns: 'rendimentos',
  bonus: 'bonus',
  gift: 'presentes',
  otherIn: 'outras_entradas',
}

function decode<T extends string>(codes: Record<T, string>, code?: string): T {
  const key = (Object.keys(codes) as T[]).find((key) => codes[key] === code)
  if (!key) throw new Error('O catálogo do banco é incompatível com o app.')
  return key
}

export function encodeCard(card: Card) {
  return {
    id: card.id,
    nome: card.name,
    id_estampa: styles[card.styleId],
    saldo_inicial_centavos: card.openingCents,
  }
}

export function encodePlan(plan: SavingsPlan) {
  return {
    id: plan.id,
    nome: plan.name,
    meta_centavos: plan.targetCents,
    reserva_contas_centavos: plan.billsCents,
  }
}

export function encodeDebit(debit: Debit) {
  return {
    id: debit.id,
    descricao: debit.description,
    id_conta: debit.accountId,
    id_categoria: categoryCodes[debit.categoryId],
    primeiro_vencimento: debit.firstDue,
    total_centavos: debit.totalCents,
    quantidade_parcelas: debit.count,
    parcelas_ativas: debit.activeCount,
  }
}

function decodeDebit(item: ReturnType<typeof encodeDebit>): Debit {
  return {
    id: item.id,
    description: item.descricao,
    accountId: item.id_conta,
    categoryId: decode(categoryCodes, item.id_categoria),
    firstDue: item.primeiro_vencimento,
    totalCents: item.total_centavos,
    count: item.quantidade_parcelas,
    activeCount: item.parcelas_ativas,
  }
}

export function encodeRecurringIncome(income: RecurringIncome) {
  return {
    id: income.id,
    descricao: income.description,
    id_conta: income.accountId,
    id_categoria: categoryCodes[income.categoryId],
    primeiro_recebimento: income.firstDue,
    valor_centavos: income.amountCents,
    quantidade_meses: income.count,
    meses_ativos: income.activeCount,
    forma_recebimento: income.method === 'cash' ? 'dinheiro' : income.method,
  }
}

function decodeMethod(code?: string) {
  if (code === 'dinheiro') return 'cash'
  if (code === 'pix') return 'pix'
  return undefined
}

function decodeRecurringIncome(item: ReturnType<typeof encodeRecurringIncome>): RecurringIncome {
  return {
    id: item.id,
    description: item.descricao,
    accountId: item.id_conta,
    categoryId: decode(categoryCodes, item.id_categoria),
    firstDue: item.primeiro_recebimento,
    amountCents: item.valor_centavos,
    count: item.quantidade_meses,
    activeCount: item.meses_ativos,
    method: decodeMethod(item.forma_recebimento),
  }
}

export function encodeTransaction(entry: Transaction) {
  const base = {
    id: entry.id,
    data_lancamento: entry.date,
    descricao: entry.description,
    valor_centavos: entry.amountCents,
    id_conta: entry.accountId,
  }
  if (entry.categoryId === undefined)
    return { ...base, tipo: 'transferencia', id_conta_destino: entry.destinationId }
  return {
    ...base,
    tipo: categories[entry.categoryId].type === 'income' ? 'entrada' : 'saida',
    id_categoria: categoryCodes[entry.categoryId],
    forma_pagamento: entry.method === 'cash' ? 'dinheiro' : entry.method,
    id_meta_contas: entry.billPlanId,
  }
}

export function encodeSettings(profile: Profile) {
  return {
    nome: profile.name,
    id_tema: themes[profile.themeId],
    saldo_inicial_centavos: profile.openingCents,
  }
}

export function encodeProfile(profile: Profile) {
  return {
    id: profile.id,
    ...encodeSettings(profile),
    cartoes: profile.cards.map(encodeCard),
    rendas_mensais: profile.monthlyIncomes,
    debitos: profile.debits.map(encodeDebit),
    entradas_automaticas: profile.recurringIncomes.map(encodeRecurringIncome),
    lancamentos: profile.transactions.filter((t) => !isAutomatic(t)).map(encodeTransaction),
    metas: Object.fromEntries(
      Object.entries(profile.plans).flatMap(([month, plan]) =>
        plan ? [[month, encodePlan(plan)]] : [],
      ),
    ),
  }
}

export interface UserSummary {
  id: string
  nome: string
  id_tema: string
}

export interface ApiProfile extends UserSummary {
  versao: number
  contas: {
    id: string
    nome: string | null
    id_estampa: string | null
    saldo_inicial_centavos: number
    saldo_centavos: number
  }[]
  rendas_mensais: Record<string, number>
  debitos: ReturnType<typeof encodeDebit>[]
  entradas_automaticas: ReturnType<typeof encodeRecurringIncome>[]
  lancamentos: (ReturnType<typeof encodeTransaction> & {
    id_debito?: string
    numero_parcela?: number
    id_entrada_automatica?: string
    numero_recebimento?: number
  })[]
  metas: Record<string, ReturnType<typeof encodePlan>>
}

export function decodeSummary(item: UserSummary): Profile {
  return { ...emptyLedger(), id: item.id, name: item.nome, themeId: decode(themes, item.id_tema) }
}

function decodeTransaction(item: ApiProfile['lancamentos'][number]): Transaction {
  const base = {
    id: item.id,
    date: item.data_lancamento,
    description: item.descricao,
    amountCents: item.valor_centavos,
    accountId: item.id_conta,
  }
  if ('id_conta_destino' in item) return { ...base, destinationId: item.id_conta_destino }
  return {
    ...base,
    categoryId: decode(categoryCodes, item.id_categoria),
    debitId: item.id_debito,
    recurringIncomeId: item.id_entrada_automatica,
    installment: item.numero_parcela ?? item.numero_recebimento,
    method: decodeMethod(item.forma_pagamento),
    billPlanId: item.id_meta_contas,
  }
}

export function decodeProfile(item: ApiProfile): Profile {
  if (
    !item.rendas_mensais ||
    !Array.isArray(item.debitos) ||
    !Array.isArray(item.entradas_automaticas)
  )
    throw new Error('Atualize a API e execute a migração do banco antes de usar o memimei.')
  const wallet = item.contas.find((c) => c.id === walletId)
  if (!wallet) throw new Error('A conta principal está indisponível.')
  return {
    ...decodeSummary(item),
    version: item.versao,
    debits: item.debitos.map(decodeDebit),
    recurringIncomes: item.entradas_automaticas.map(decodeRecurringIncome),
    monthlyIncomes: item.rendas_mensais,
    openingCents: wallet.saldo_inicial_centavos,
    cards: item.contas
      .filter((c) => c.id !== walletId)
      .map((c) => {
        if (!c.nome || !c.id_estampa) throw new Error('Confira o cartão vinculado à conta.')
        return {
          id: c.id,
          name: c.nome,
          styleId: decode(styles, c.id_estampa),
          openingCents: c.saldo_inicial_centavos,
        }
      }),
    transactions: item.lancamentos.map(decodeTransaction),
    plans: Object.fromEntries(
      Object.entries(item.metas).map(([month, plan]) => [
        month,
        {
          id: plan.id,
          name: plan.nome,
          targetCents: plan.meta_centavos,
          billsCents: plan.reserva_contas_centavos,
        },
      ]),
    ),
  }
}
