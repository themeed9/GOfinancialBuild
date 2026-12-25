import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Modal, PanResponder, Platform, Pressable, ScrollView, Share, StyleSheet, Switch, TextInput, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CurrencyPicker } from '@/components/CurrencyPicker';
import { Avatar } from '@/components/Avatar';
import { ChevronIcon, CloseIcon, PathIcon, PencilIcon } from '@/components/icons';
import { PressScale, spring, useReduceMotion } from '@/components/motion';
import { ICONS, PRIVACY, TERMS } from '@/components/settings/content';
import { SettingsRow } from '@/components/settings/SettingsRow';
import { getCurrency } from '@/core/currencies';
import { transactionsToCsv } from '@/core/export';
import { MAX_RELEASE_SPEED, rubberBand, shouldCloseSheet } from '@/core/motion';
import { normalizeUsername, validateUsername } from '@/core/username';
import { confirmAction, notify } from '@/lib/dialogs';
import { pickProfilePhoto } from '@/lib/profilePhoto';
import { useAppData } from '@/state/AppDataProvider';
import { useTheme } from '@/theme';
import { goBack } from '@/lib/navigation';

type Tab = 'profile' | 'settings' | 'terms' | 'privacy';
const TABS: { key: Tab; label: string }[] = [
  { key: 'profile', label: 'Profile' },
  { key: 'settings', label: 'Settings' },
  { key: 'terms', label: 'Terms' },
  { key: 'privacy', label: 'Privacy' },
];

/**
 * Settings sheet (V2) with Profile / Settings / Terms / Privacy tabs.
 *
 * The sheet runs its own motion: it springs up, the page behind dims as it
 * rises, and it can be dragged down by its top part. Let go and it closes if
 * it would coast far enough, otherwise it springs back carrying the
 * finger's speed. The close button and the dimmed page close it the same way.
 */
export default function SettingsSheet() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const reduce = useReduceMotion();
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.key === params.tab) ? (params.tab as Tab) : 'settings');
  const [offset] = useState(() => new Animated.Value(reduce ? 0 : screenHeight));
  useEffect(() => {
    if (reduce) offset.setValue(0);
    else spring(offset, 0, 'sheetOpen', { pixels: true }).start();
    // Opens once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sheet = useMemo(() => {
    // Plain mutable state for the gesture; nothing here is drawn.
    const g0 = { closing: false, dragBase: 0 };
    const close = (velocity = 0) => {
      if (g0.closing) return;
      g0.closing = true;
      if (reduce) return goBack();
      spring(offset, screenHeight, 'sheetClose', { velocity, pixels: true }).start(() => goBack());
    };
    const travel = (dy: number) => g0.dragBase + dy - DRAG_SLOP * Math.sign(dy);
    const settle = (dy: number, vy: number) => {
      g0.dragBase = 0;
      if (shouldCloseSheet(dy, vy, screenHeight)) close(Math.max(vy, 0));
      else spring(offset, 0, 'sheetOpen', { velocity: Math.max(-MAX_RELEASE_SPEED / 2, Math.min(MAX_RELEASE_SPEED / 2, vy)), pixels: true }).start();
    };
    const drag = PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > DRAG_SLOP && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderTerminationRequest: () => false,
      // Catch it where it is if it is still moving.
      onPanResponderGrant: () => offset.stopAnimation((v) => (g0.dragBase = v)),
      onPanResponderMove: (_, g) => {
        const dy = travel(g.dy);
        offset.setValue(dy >= 0 ? dy : rubberBand(dy));
      },
      onPanResponderRelease: (_, g) => settle(travel(g.dy), g.vy * 1000),
      onPanResponderTerminate: () => settle(0, 0),
    });
    return { close, drag };
  }, [offset, reduce, screenHeight]);
  const { close, drag } = sheet;

  return (
    <View style={styles.root}>
      <Animated.View
        style={[styles.scrim, { opacity: offset.interpolate({ inputRange: [0, screenHeight], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>
        <Pressable style={styles.fill} onPress={() => close()} accessibilityLabel="Close settings" />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheet,
          { backgroundColor: theme.colors.background, marginTop: insets.top + 12, paddingBottom: insets.bottom, transform: [{ translateY: offset }] },
        ]}>
        <View {...drag.panHandlers} style={DRAG_AREA}>
          <View style={styles.handleArea} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={[styles.handle, { backgroundColor: theme.colors.outlineVariant }]} />
          </View>
          <View style={[styles.titleRow, { paddingHorizontal: theme.spacing.xl, paddingTop: theme.spacing.sm }]}>
            <AppText variant="headlineSmall" accessibilityRole="header" style={{ fontFamily: theme.font('600') }}>
              Settings
            </AppText>
            <PressScale
              scaleTo={0.9}
              onPress={() => close()}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={[styles.close, { backgroundColor: theme.colors.surfaceContainer }]}>
              <CloseIcon color={theme.colors.onSurface} />
            </PressScale>
          </View>
          <Tabs value={tab} onChange={setTab} reduce={reduce} />
        </View>
        <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.md }}>
          {tab === 'profile' && <ProfileTab />}
          {tab === 'settings' && <SettingsTab onLegal={() => setTab('terms')} />}
          {tab === 'terms' && <Doc items={TERMS} />}
          {tab === 'privacy' && <Doc items={PRIVACY} />}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

/** With a mouse, dragging would otherwise select the title and the browser would cancel the drag. */
const DRAG_AREA = Platform.OS === 'web' ? ({ userSelect: 'none' } as unknown as ViewStyle) : undefined;

/** A finger must move this far before a drag starts; counted from there so the sheet doesn't leap. */
const DRAG_SLOP = 8;

/** The tab row. Its underline slides to the chosen tab and stretches to its width. */
function Tabs({ value, onChange, reduce }: { value: Tab; onChange(tab: Tab): void; reduce: boolean }) {
  const theme = useTheme();
  const index = TABS.findIndex((t) => t.key === value);
  const [layouts, setLayouts] = useState<({ x: number; width: number } | null)[]>(() => TABS.map(() => null));
  const [position] = useState(() => new Animated.Value(index));

  useEffect(() => {
    if (reduce) position.setValue(index);
    else spring(position, index, 'indicator').start();
  }, [index, reduce, position]);

  const measured = layouts.every((l) => l !== null) ? (layouts as { x: number; width: number }[]) : null;
  const range = TABS.map((_, i) => i);

  return (
    <View accessibilityRole="tablist" style={[styles.tabs, { marginHorizontal: theme.spacing.xl, borderBottomColor: theme.colors.outlineVariant }]}>
      {TABS.map((t, i) => {
        const on = t.key === value;
        return (
          <Pressable
            key={t.key}
            onPress={() => onChange(t.key)}
            onLayout={(e) => {
              const { x, width } = e.nativeEvent.layout;
              setLayouts((all) => all.map((l, k) => (k === i ? { x, width } : l)));
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.tab, { borderBottomColor: on && !measured ? theme.colors.primary : 'transparent' }]}>
            <AppText variant="bodyLarge" color={on ? 'primary' : 'onSurfaceVariant'}>
              {t.label}
            </AppText>
          </Pressable>
        );
      })}
      {measured && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.underline,
            {
              backgroundColor: theme.colors.primary,
              // A 1-point bar moved to the tab's centre and stretched to its width.
              transform: [
                { translateX: position.interpolate({ inputRange: range, outputRange: measured.map((l) => l.x + l.width / 2 - 0.5) }) },
                { scaleX: position.interpolate({ inputRange: range, outputRange: measured.map((l) => l.width) }) },
              ],
            },
          ]}
        />
      )}
    </View>
  );
}

function ProfileTab() {
  const theme = useTheme();
  const { settings, updateSettings, memberSince } = useAppData();
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const currency = getCurrency(settings.currency);

  const pickPhoto = async () => {
    setBusy(true);
    try {
      const photo = await pickProfilePhoto();
      if (photo) await updateSettings({ photo });
    } catch {
      notify('Could not use that photo', 'Please try another one.');
    } finally {
      setBusy(false);
    }
  };

  const rows: { icon: string; label: string; value: string; onPress?(): void }[] = [
    { icon: ICONS.currency, label: 'Currency', value: `${currency.code} · ${currency.name}`, onPress: () => setPicking(true) },
    { icon: ICONS.globe, label: 'Locale', value: settings.locale },
    {
      icon: ICONS.calendar,
      label: 'Member since',
      value: memberSince ? new Intl.DateTimeFormat(settings.locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(memberSince) : '—',
    },
  ];

  return (
    <>
      <View style={[styles.center, { gap: theme.spacing.lg }]}>
        <View style={styles.avatarWrap}>
          <Avatar photo={settings.photo} size={120} />
          <Pressable
            onPress={pickPhoto}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={settings.photo ? 'Change profile photo' : 'Add profile photo'}
            style={[styles.camera, { backgroundColor: theme.colors.primary, borderColor: theme.colors.background }]}>
            <PathIcon d={ICONS.camera} color={theme.colors.onPrimary} size={20} />
          </Pressable>
        </View>
        <Pressable onPress={() => setEditing(true)} accessibilityRole="button" accessibilityLabel={`Username ${settings.username}. Edit`} style={styles.nameRow}>
          <AppText variant="headlineSmall" style={{ fontFamily: theme.font('600') }}>
            {settings.username ? settings.username.charAt(0).toUpperCase() + settings.username.slice(1) : ''}
          </AppText>
          <PencilIcon color={theme.colors.primary} size={18} />
        </Pressable>
        {settings.photo && (
          <Pressable onPress={() => updateSettings({ photo: null })} accessibilityRole="button" hitSlop={10}>
            <AppText variant="labelLarge" color="error">
              Remove photo
            </AppText>
          </Pressable>
        )}
      </View>
      <View style={[styles.card, { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.surfaceContainerLowest }]}>
        {rows.map((r, i) => {
          const content = (
            <>
              <PathIcon d={r.icon} color={theme.colors.primary} size={20} />
              <View style={styles.flex}>
                <AppText variant="bodySmall" color="onSurfaceVariant">
                  {r.label}
                </AppText>
                <AppText variant="titleMedium" style={{ fontFamily: theme.font('500') }}>
                  {r.value}
                </AppText>
              </View>
              {r.onPress && <ChevronIcon color={theme.colors.outline} />}
            </>
          );
          const style = [styles.infoRow, i < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.colors.outlineVariant }];
          return r.onPress ? (
            <Pressable key={r.label} onPress={r.onPress} accessibilityRole="button" accessibilityLabel={`${r.label}: ${r.value}. Change`} style={style}>
              {content}
            </Pressable>
          ) : (
            <View key={r.label} style={style} accessible accessibilityLabel={`${r.label}: ${r.value}`}>
              {content}
            </View>
          );
        })}
      </View>
      <EditUsername visible={editing} initial={settings.username ?? ''} onClose={() => setEditing(false)} onSave={(u) => updateSettings({ username: u })} />
      <CurrencyPicker visible={picking} value={settings.currency} onSelect={(code) => updateSettings({ currency: code })} onClose={() => setPicking(false)} />
    </>
  );
}

function EditUsername({ visible, initial, onClose, onSave }: { visible: boolean; initial: string; onClose(): void; onSave(u: string): Promise<void> }) {
  const theme = useTheme();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const save = async () => {
    const r = validateUsername(value);
    if (!r.ok) return setError(r.error);
    await onSave(r.username);
    onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} onShow={() => setValue(initial)}>
      <View style={styles.dialogScrim}>
        <View style={[styles.dialog, { backgroundColor: theme.colors.background, gap: theme.spacing.md }]}>
          <AppText variant="titleLarge" accessibilityRole="header" style={{ fontFamily: theme.font('600') }}>
            Edit username
          </AppText>
          <View style={[styles.inputRow, { borderBottomColor: error ? theme.colors.error : theme.colors.primary, borderBottomWidth: focused ? 3 : 2 }]}>
            <AppText variant="titleLarge" color="onSurfaceVariant">
              @
            </AppText>
            <TextInput
              value={value}
              onChangeText={(t) => {
                setError(null);
                setValue(normalizeUsername(t));
              }}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="Username"
              style={[theme.text.titleLarge, styles.flex, { color: theme.colors.onSurface , outlineWidth: 0 }]}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
            />
          </View>
          {error && (
            <AppText variant="bodySmall" color="error" accessibilityRole="alert">
              {error}
            </AppText>
          )}
          <View style={styles.dialogActions}>
            <Button label="Cancel" variant="secondary" onPress={onClose} />
            <Button label="Save" onPress={save} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function SettingsTab({ onLegal }: { onLegal(): void }) {
  const theme = useTheme();
  const { settings, updateSettings, transactions, deleteAllData } = useAppData();
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && theme.dark);

  const exportData = async () => {
    try {
      await Share.share({ title: 'GOfinancial export', message: transactionsToCsv(transactions) });
    } catch {
      notify('Export failed', 'Please try again.');
    }
  };

  const confirmDelete = async () => {
    const ok = await confirmAction(
      'Delete all data?',
      'This removes every expense, your budget and your username from this phone. Export first if you want a copy.',
      'Delete',
    );
    if (!ok) return;
    await deleteAllData();
    router.dismissAll();
    router.replace('/setup/welcome');
  };

  return (
    <>
      <SettingsRow
        icon={ICONS.globe}
        title="Language"
        subtitle="More languages are coming"
        right={
          <View style={[styles.select, { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.background }]}>
            <AppText variant="bodyMedium">English</AppText>
          </View>
        }
      />
      <SettingsRow
        icon={ICONS.sun}
        title="Dark Mode"
        subtitle={settings.theme === 'system' ? 'Following your phone' : dark ? 'On' : 'Off'}
        right={
          <Switch
            value={dark}
            onValueChange={(on) => updateSettings({ theme: on ? 'dark' : 'light' })}
            accessibilityLabel="Dark mode"
            trackColor={{ true: theme.colors.primary, false: theme.colors.surfaceContainerHigh }}
          />
        }
      />
      <SettingsRow icon={ICONS.info} title="About GOfinancial" subtitle={`Version ${Constants.expoConfig?.version ?? '1.0.0'}`} />
      <SettingsRow icon={ICONS.download} title="Export Data" subtitle="Download your expenses as CSV" action="Export" onPress={exportData} />
      <SettingsRow
        icon={ICONS.wallet}
        title="Budget"
        subtitle="Track against a goal"
        action="Set Budget"
        onPress={() => router.push({ pathname: '/setup/budget', params: { mode: 'edit' } })}
      />
      <SettingsRow icon={ICONS.gavel} title="Legal" subtitle="Terms & Privacy" onPress={onLegal} />
      <View style={[styles.divider, { backgroundColor: theme.colors.outlineVariant }]} />
      <Pressable
        onPress={confirmDelete}
        accessibilityRole="button"
        style={[styles.danger, { backgroundColor: theme.colors.errorContainer }]}>
        <PathIcon d={ICONS.trash} color={theme.colors.onErrorContainer} size={20} />
        <AppText variant="titleMedium" color="onErrorContainer" style={{ fontFamily: theme.font('700') }}>
          Delete all data
        </AppText>
      </Pressable>
    </>
  );
}

function Doc({ items }: { items: { heading: string; body: string }[] }) {
  const theme = useTheme();
  return (
    <>
      {items.map((s) => (
        <View key={s.heading} style={{ gap: theme.spacing.xxs }}>
          <AppText variant="titleMedium" accessibilityRole="header" style={{ fontFamily: theme.font('600') }}>
            {s.heading}
          </AppText>
          <AppText variant="bodyMedium" color="onSurfaceVariant" style={{ lineHeight: 22 }}>
            {s.body}
          </AppText>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  fill: { flex: 1 },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.4)' },
  handleArea: { alignItems: 'center', paddingTop: 10, paddingBottom: 4 },
  handle: { width: 36, height: 4, borderRadius: 2 },
  underline: { position: 'absolute', left: 0, bottom: 0, width: 1, height: 2 },
  sheet: { flex: 1, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, marginTop: 12 },
  tab: { paddingHorizontal: 12, minHeight: 48, justifyContent: 'center', borderBottomWidth: 2 },
  center: { alignItems: 'center' },
  avatarWrap: { width: 120, height: 120 },
  camera: { position: 'absolute', right: -4, bottom: -4, width: 44, height: 44, borderRadius: 22, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  card: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 14, minHeight: 64 },
  select: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  divider: { height: 1, marginVertical: 4 },
  danger: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderRadius: 12, paddingHorizontal: 20 },
  dialogScrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  dialog: { borderRadius: 24, padding: 24 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 2, paddingBottom: 4 },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
