import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { addDays, dayLabel, formatShortDay, toDayKey } from '@/services/dateUtils';

const WEEKDAYS = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];

export interface ItemActionsTarget {
  title: string;
  emoji: string;
  day: Date;
  weekly: boolean;
}

interface Props {
  target: ItemActionsTarget | null;
  onClose: () => void;
  onMakeWeekly: () => void;
  onStopWeekly: () => void;
  onCopyTo: (dayKey: string) => void;
  onRemove: () => void;
}

/** The menu a long press on a play or a chore opens: weekly, copy to another day, remove. */
export function ItemActions({ target, onClose, onMakeWeekly, onStopWeekly, onCopyTo, onRemove }: Props) {
  const insets = useSafeAreaInsets();
  if (!target) return null;
  const weekday = WEEKDAYS[target.day.getDay()];
  const days = Array.from({ length: 7 }, (_, i) => addDays(target.day, i + 1));
  const act = (fn: () => void) => () => {
    onClose();
    fn();
  };

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Luk" />
      <View style={[styles.sheet, { paddingBottom: Math.max(spacing.lg, insets.bottom) }]}>
        <Text style={styles.title} numberOfLines={1}>
          {target.emoji} {target.title}
        </Text>

        {target.weekly ? (
          <Row icon="repeat" label={`Stop gentagelse hver ${weekday}`} onPress={act(onStopWeekly)} />
        ) : (
          <Row icon="repeat" label={`Gentag hver ${weekday}`} onPress={act(onMakeWeekly)} />
        )}

        <Text style={styles.section}>Kopiér til</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
          {days.map((d) => (
            <Pressable
              key={toDayKey(d)}
              onPress={act(() => onCopyTo(toDayKey(d)))}
              style={({ pressed }) => [styles.day, { opacity: pressed ? 0.7 : 1 }]}
              accessibilityLabel={`Kopiér til ${dayLabel(d)}`}
            >
              <Text style={styles.dayName}>{formatShortDay(d)}</Text>
              <Text style={styles.dayNum}>{d.getDate()}.</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Row
          icon="trash-outline"
          label={target.weekly ? `Fjern kun fra ${dayLabel(target.day).toLowerCase()}` : 'Fjern'}
          danger
          onPress={act(onRemove)}
        />
        <Row icon="close" label="Annuller" onPress={onClose} />
      </View>
    </Modal>
  );
}

function Row({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const color = danger ? colors.danger : colors.textStrong;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
      <Ionicons name={icon} size={22} color={color} />
      <Text style={[styles.rowText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  title: { ...typography.title, color: colors.textStrong, marginBottom: spacing.sm },
  section: { ...typography.bodySmall, color: colors.textSubtle, marginTop: spacing.md },
  days: { gap: spacing.sm, paddingVertical: spacing.sm },
  day: {
    width: 56,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  dayName: { ...typography.bodySmall, color: colors.textSubtle },
  dayNum: { ...typography.heading, color: colors.textStrong },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  rowText: { ...typography.body, fontWeight: '600' },
});
