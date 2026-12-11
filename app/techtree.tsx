import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { useChoreSchedule } from '@/hooks/useChoreSchedule';
import { CATALOG_CHORES } from '@/services/choreService';
import {
  completionCounts,
  TECHTREE_URL,
  techtreeService,
  TechtreeState,
  TIMES_TO_TICK,
} from '@/services/techtreeService';

export default function TechtreeScreen() {
  const { items } = useChoreSchedule();
  const [state, setState] = useState<TechtreeState | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    techtreeService.state().then(setState);
    return techtreeService.subscribe(setState);
  }, []);

  const connect = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const child = await techtreeService.connect(code);
      setCode('');
      const r = await techtreeService.sync(items);
      setMessage(
        `Forbundet til ${child}s træ.` +
          (r.ticked.length ? ` ${r.ticked.length} delmål er sat flueben ved.` : ''),
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Noget gik galt.');
    } finally {
      setBusy(false);
    }
  };

  const syncNow = async () => {
    setBusy(true);
    const r = await techtreeService.sync(items);
    setMessage(
      r.error ??
        (r.ticked.length
          ? `Flueben sat ved: ${r.ticked.join(', ')}.`
          : 'Alt er opdateret.'),
    );
    setBusy(false);
  };

  if (!state) return <View style={styles.root} />;

  const counts = completionCounts(items);
  const ticked = new Set(state.ticked);
  const linked = CATALOG_CHORES.filter((c) => c.techtree?.subgoal && (counts.get(c.id) ?? 0) > 0);

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
      <Text style={typography.title}>🌳 Techtree</Text>
      <Text style={styles.body}>
        Hver opgave i appen hører til et livsfærdighedsmål i Techtree. Når en opgave er klaret{' '}
        {TIMES_TO_TICK} gange, sætter appen flueben ved det tilsvarende delmål i barnets træ.
      </Text>

      {state.connected ? (
        <View style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="checkmark-circle" size={24} color={colors.success} />
            <Text style={styles.cardTitle}>Forbundet til {state.childName}s træ</Text>
          </View>
          {state.lastSyncAt ? (
            <Text style={styles.small}>
              Sidst synkroniseret {new Date(state.lastSyncAt).toLocaleString('da-DK')}
            </Text>
          ) : null}
          <PrimaryButton label="Synkronisér nu" icon="sync" onPress={syncNow} disabled={busy} />
          <PrimaryButton
            label="Afbryd forbindelsen"
            icon="log-out"
            variant="ghost"
            onPress={() => techtreeService.disconnect()}
            disabled={busy}
          />
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Forbind med forældrekoden</Text>
          <Text style={styles.small}>
            Brug den forældrekode, du har fået fra skolen til {TECHTREE_URL.replace('https://', '')}.
          </Text>
          <TextInput
            value={code}
            onChangeText={setCode}
            placeholder="Forældrekode"
            autoCapitalize="characters"
            autoCorrect={false}
            style={styles.input}
            placeholderTextColor={colors.textSubtle}
          />
          <PrimaryButton
            label="Forbind"
            icon="link"
            onPress={connect}
            disabled={busy || code.trim().length === 0}
          />
        </View>
      )}

      {state.lastError || message ? (
        <Text style={styles.message}>{message ?? state.lastError}</Text>
      ) : null}

      {linked.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={styles.cardTitle}>Klarede opgaver</Text>
          {linked.map((c) => {
            const n = counts.get(c.id) ?? 0;
            const done = ticked.has(`${c.techtree!.goal}|${c.techtree!.subgoal!.trim()}`);
            return (
              <View key={c.id} style={styles.line}>
                <Text style={{ fontSize: 22 }}>{c.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lineTitle}>{c.title}</Text>
                  <Text style={styles.small}>
                    {c.techtree!.goalTitle} · {c.techtree!.subgoal}
                  </Text>
                </View>
                <Text style={[styles.count, done && { color: colors.success }]}>
                  {done ? '✓' : `${Math.min(n, TIMES_TO_TICK)}/${TIMES_TO_TICK}`}
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  body: { ...typography.body, color: colors.textSubtle },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardTitle: { ...typography.heading, color: colors.textStrong },
  small: { ...typography.bodySmall, color: colors.textSubtle },
  input: {
    ...typography.body,
    color: colors.textStrong,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  message: { ...typography.body, color: colors.textStrong },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  lineTitle: { ...typography.body, color: colors.textStrong },
  count: { ...typography.heading, color: colors.secondary },
});
