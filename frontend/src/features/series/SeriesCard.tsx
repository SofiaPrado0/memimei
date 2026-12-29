import type { PropsWithChildren, ReactNode } from 'react'
import { View, StyleSheet, useWindowDimensions } from 'react-native'
import { Banner } from '@/components/Banner'
import { Typography } from '@/components/Typography'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { useTheme } from '@/theme/ThemeProvider'

interface Props {
  label: string
  amount?: number
  detail: ReactNode
}

export function SeriesCard({ label, amount, detail, children }: PropsWithChildren<Props>) {
  const { colors, balanceHeight } = useTheme()
  const { money } = useWorkspace()
  const compact = useWindowDimensions().width < 365
  const value = amount === undefined ? 'A definir' : money(amount)
  const fontSize = value.length > 12 ? (compact ? 16 : 18) : compact ? 21 : 24
  return (
    <View style={[styles.shadow, { backgroundColor: colors.shadow }]}>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.panel }]}>
        <Banner height={compact ? balanceHeight.small : balanceHeight.regular}>
          <Typography variant="bold">{label}</Typography>
          <Typography variant="title" fit style={{ fontSize }}>
            {value}
          </Typography>
          {detail}
        </Banner>
        <View style={[styles.body, { borderColor: colors.outline }]}>{children}</View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  shadow: { paddingBottom: 4, borderRadius: 24 },
  card: { borderWidth: 2, borderRadius: 23, overflow: 'hidden' },
  body: { paddingHorizontal: 15, paddingVertical: 13, gap: 7, borderTopWidth: 1.5 },
})
