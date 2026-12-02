import { Pressable, StyleSheet, View } from 'react-native';

import { getCategory } from '@/core/categories';
import { formatMoney } from '@/core/money';
import type { Transaction } from '@/core/types';
import { useTheme } from '@/theme';
import { AppText } from './AppText';
import { CategoryIcon } from './CategoryIcon';
import { PencilIcon } from './icons';

interface Props {
  transaction: Transaction;
  locale: string;
  onEdit(transaction: Transaction): void;
}

export function TransactionRow({ transaction, locale, onEdit }: Props) {
  const theme = useTheme();
  const category = getCategory(transaction.categoryId);
  const amount = formatMoney(transaction.amountMinor, transaction.currency, locale, { trimZeroFraction: true });

  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: theme.colors.surfaceContainerLowest,
          borderRadius: theme.radius.xl,
          boxShadow: theme.elevation.sm,
          paddingLeft: theme.spacing.md,
          gap: theme.spacing.sm,
        },
      ]}>
      <CategoryIcon category={category} size={32} />
      <View style={styles.text}>
        {/* The description is the main line; the category is shown under it (or alone when there is no description). */}
        <AppText variant="bodyLarge" style={{ fontFamily: theme.font('500') }} numberOfLines={1}>
          {transaction.note || category.name}
        </AppText>
        {transaction.note !== '' && (
          <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
            {category.name}
          </AppText>
        )}
      </View>
      <AppText variant="titleMedium" color="onSurfaceVariant" style={{ fontFamily: theme.font('700') }}>
        {amount}
      </AppText>
      <Pressable
        onPress={() => onEdit(transaction)}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${transaction.note || category.name}, ${amount}`}
        hitSlop={14}
        style={({ pressed }) => [styles.edit, { opacity: pressed ? 0.5 : 1 }]}>
        {/* Same height as the amount text; hitSlop keeps a 44pt touch target */}
        <PencilIcon color={theme.colors.primary} size={18} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingRight: 16 },
  text: { flex: 1 },
  edit: { marginLeft: 4, alignItems: 'center', justifyContent: 'center' },
});
