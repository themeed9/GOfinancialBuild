import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { addDays, periodRange, recentDays, startOfDay } from '@/core/dates';
import { useTheme } from '@/theme';
import { AppText } from './AppText';
import { ChevronIcon, CloseIcon } from './icons';

interface Props {
  /** Selected day (start of day, epoch ms) */
  value: number;
  onChange(dayStart: number): void;
  now: number;
  locale: string;
}

const QUICK_DAYS = 7;

/**
 * "When did you spend this?" — Today by default, one tap for recent days,
 * and a small calendar for anything older. Future days cannot be chosen.
 */
export function DayPicker({ value, onChange, now, locale }: Props) {
  const theme = useTheme();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const days = recentDays(now, QUICK_DAYS);
  const olderSelected = !days.includes(value);

  const label = (d: number, i: number) =>
    i === 0 ? 'Today' : i === 1 ? 'Yesterday' : new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric' }).format(d);

  const chip = (key: string, text: string, selected: boolean, onPress: () => void, a11y: string) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={a11y}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.colors.primary : theme.colors.surfaceContainerLowest,
          borderColor: selected ? theme.colors.primary : theme.colors.outlineVariant,
        },
      ]}>
      <AppText variant="labelLarge" color={selected ? 'onPrimary' : 'onSurfaceVariant'} style={{ fontFamily: theme.font('600') }}>
        {text}
      </AppText>
    </Pressable>
  );

  const longDate = (d: number) => new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(d);

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Day of the expense" contentContainerStyle={styles.row}>
        {olderSelected &&
          chip('older', new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(value), true, () => setCalendarOpen(true), longDate(value))}
        {days.map((d, i) => chip(String(d), label(d, i), d === value, () => onChange(d), longDate(d)))}
        {chip('earlier', 'Earlier…', false, () => setCalendarOpen(true), 'Pick an earlier date')}
      </ScrollView>
      <CalendarModal
        visible={calendarOpen}
        value={value}
        now={now}
        locale={locale}
        onClose={() => setCalendarOpen(false)}
        onPick={(d) => {
          onChange(d);
          setCalendarOpen(false);
        }}
      />
    </>
  );
}

function CalendarModal({ visible, value, now, locale, onClose, onPick }: { visible: boolean; value: number; now: number; locale: string; onClose(): void; onPick(d: number): void }) {
  const theme = useTheme();
  const today = startOfDay(now);
  const [month, setMonth] = useState(() => periodRange(value, 'month').start);
  const range = periodRange(month, 'month');
  const lead = (new Date(range.start).getDay() + 6) % 7; // Monday first
  const cells: (number | null)[] = Array(lead).fill(null);
  for (let d = range.start; d < range.end; d = addDays(d, 1)) cells.push(d);
  while (cells.length % 7) cells.push(null);
  const canGoNext = range.end <= today;
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(new Date(2026, 10, 2 + i)));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} onShow={() => setMonth(periodRange(value, 'month').start)}>
      <View style={styles.scrim}>
        <View style={[styles.sheet, { backgroundColor: theme.colors.background }]}>
          <View style={styles.head}>
            <Pressable onPress={() => setMonth(periodRange(addDays(range.start, -1), 'month').start)} accessibilityRole="button" accessibilityLabel="Previous month" style={styles.navBtn}>
              <ChevronIcon color={theme.colors.primary} direction="left" />
            </Pressable>
            <AppText variant="titleMedium" accessibilityRole="header" style={{ fontFamily: theme.font('600') }}>
              {new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(range.start)}
            </AppText>
            <Pressable onPress={() => setMonth(range.end)} disabled={!canGoNext} accessibilityRole="button" accessibilityLabel="Next month" style={styles.navBtn}>
              <ChevronIcon color={canGoNext ? theme.colors.primary : theme.colors.outlineVariant} />
            </Pressable>
          </View>
          <View style={styles.week}>
            {weekdays.map((w, i) => (
              <AppText key={i} variant="labelSmall" color="outline" style={styles.cellText}>
                {w}
              </AppText>
            ))}
          </View>
          {Array.from({ length: cells.length / 7 }, (_, r) => (
            <View key={r} style={styles.week}>
              {cells.slice(r * 7, r * 7 + 7).map((d, c) => {
                if (d === null) return <View key={c} style={styles.cell} />;
                const future = d > today;
                const selected = d === value;
                return (
                  <Pressable
                    key={c}
                    disabled={future}
                    onPress={() => onPick(d)}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: future }}
                    accessibilityLabel={new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(d)}
                    style={[
                      styles.cell,
                      styles.day,
                      selected && { backgroundColor: theme.colors.primary },
                      d === today && !selected && { borderWidth: 1.5, borderColor: theme.colors.primary },
                    ]}>
                    <AppText
                      variant="bodyMedium"
                      color={selected ? 'onPrimary' : future ? 'outlineVariant' : 'onSurface'}
                      style={{ fontFamily: theme.font(selected || d === today ? '700' : '400') }}>
                      {new Date(d).getDate()}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
            <CloseIcon color={theme.colors.onSurfaceVariant} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 2 },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 20 },
  sheet: { borderRadius: 24, padding: 16, gap: 4 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  cellText: { flex: 1, textAlign: 'center' },
  day: { borderRadius: 999 },
  close: { alignSelf: 'center', width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
