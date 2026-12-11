import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AMOUNT_ERRORS, AmountEntry } from '@/components/AmountEntry';
import { CategoryGrid } from '@/components/CategoryGrid';
import { DayPicker } from '@/components/DayPicker';
import { Keypad } from '@/components/Keypad';
import { ModalHeader } from '@/components/ModalHeader';
import { getCurrency } from '@/core/currencies';
import { occurredAtForDay, startOfDay } from '@/core/dates';
import { applyKey } from '@/core/keypad';
import { parseAmountInput } from '@/core/money';
import { useAppData } from '@/state/AppDataProvider';
import { useTheme } from '@/theme';
import { goBack } from '@/lib/navigation';

const MAX_NOTE_LENGTH = 120;

/**
 * Quick Add — the product's core loop:
 * type the amount, tap a category, and it is saved.
 * The description is optional and never blocks saving.
 */
export default function QuickAddScreen() {
  const theme = useTheme();
  const { settings, addTransaction } = useAppData();
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [noteFocused, setNoteFocused] = useState(false);
  // History can open Add for a specific day (?day=<start of day>); otherwise today.
  const dayParam = Number(useLocalSearchParams<{ day?: string }>().day);
  const [now] = useState(() => Date.now());
  const [day, setDay] = useState(() => (Number.isFinite(dayParam) && dayParam > 0 && dayParam <= now ? startOfDay(dayParam) : startOfDay(now)));
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false);

  const saveWithCategory = async (categoryId: string) => {
    if (saving.current) return; // prevent double submission
    const parsed = parseAmountInput(text, settings.currency);
    if (!parsed.ok) {
      setError(AMOUNT_ERRORS[parsed.error]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    saving.current = true;
    try {
      Keyboard.dismiss();
      await addTransaction({ amountMinor: parsed.minor, categoryId, note: note.trim(), occurredAt: occurredAtForDay(day, Date.now()) });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      goBack();
    } catch {
      saving.current = false;
      setError('Could not save. Please try again.');
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ModalHeader title="Add expense" />
      <ScrollView contentContainerStyle={[styles.content, { padding: theme.spacing.md, gap: theme.spacing.md }]}>
        <AmountEntry
          text={text}
          currency={settings.currency}
          locale={settings.locale}
          message={error ?? 'Tap a category to save'}
          isError={error !== null}
        />
        <DayPicker value={day} onChange={setDay} now={now} locale={settings.locale} />
        <CategoryGrid onSelect={saveWithCategory} actionHint="Saves the expense in this category" />
        <TextInput
          value={note}
          onChangeText={setNote}
          onFocus={() => setNoteFocused(true)}
          onBlur={() => setNoteFocused(false)}
          placeholder="Description (optional)"
          placeholderTextColor={theme.colors.outline}
          accessibilityLabel="Description"
          accessibilityHint="Optional. Fill this in before tapping a category."
          maxLength={MAX_NOTE_LENGTH}
          returnKeyType="done"
          maxFontSizeMultiplier={2}
          style={[
            theme.text.bodyLarge,
            {
              color: theme.colors.onSurface,
              backgroundColor: theme.colors.surfaceContainerLowest,
              borderRadius: theme.radius.xl,
              borderWidth: 1,
              borderColor: noteFocused ? theme.colors.primary : theme.colors.outlineVariant,
              paddingHorizontal: theme.spacing.md,
              minHeight: 48,
              outlineWidth: 0,
            },
          ]}
        />
        <View style={styles.spacer} />
        <Keypad
          allowDecimal={getCurrency(settings.currency).decimals > 0}
          onKey={(key) => {
            setError(null);
            setText((t) => applyKey(t, key, settings.currency));
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1 },
  spacer: { flex: 1 },
});
