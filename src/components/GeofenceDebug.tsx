import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useGeofenceContext } from '../context/GeofenceContext';
import { colors } from '../theme';
import { formatDistance } from '../utils/geo';
import { formatClock } from '../utils/time';

const RADII = [50, 100, 200] as const;

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, tone ? { color: tone } : null]}>{value}</Text>
    </View>
  );
}

// Dev-only panel to prove geofencing works before wiring it into the app.
function GeofenceDebugBase() {
  const g = useGeofenceContext();
  const watching = g.status === 'watching';

  const insideLabel = g.inside === null ? '—' : g.inside ? 'Inside' : 'Outside';
  const insideTone = g.inside === null ? undefined : g.inside ? colors.brandDark : colors.danger;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Geofence test</Text>
      <Text style={styles.sub}>
        {g.status === 'idle' && 'Tap start to begin tracking your distance to the store.'}
        {g.status === 'starting' && 'Waiting for permission and the first GPS fix…'}
        {g.status === 'watching' && !g.fix && 'Searching for GPS…'}
        {g.status === 'watching' && g.fix && 'Tracking live.'}
        {g.status === 'denied' && 'Location permission denied. Enable it in system Settings.'}
        {g.status === 'error' && `Error: ${g.error}`}
      </Text>

      <Pressable
        style={[styles.primary, watching && styles.stop]}
        onPress={watching ? g.stop : g.start}
        accessibilityRole="button"
      >
        <Text style={styles.primaryText}>{watching ? 'Stop tracking' : 'Start tracking'}</Text>
      </Pressable>

      <View style={styles.stats}>
        <Stat label="Distance" value={g.distance === null ? '—' : formatDistance(g.distance)} />
        <Stat
          label="GPS accuracy"
          value={g.fix?.accuracy != null ? `±${Math.round(g.fix.accuracy)} m` : '—'}
        />
        <Stat label="Status" value={insideLabel} tone={insideTone} />
      </View>

      <Text style={styles.label}>Radius</Text>
      <View style={styles.chips}>
        {RADII.map((r) => (
          <Pressable
            key={r}
            style={[styles.chip, g.radius === r && styles.chipActive]}
            onPress={() => g.setRadius(r)}
            accessibilityRole="button"
            accessibilityState={{ selected: g.radius === r }}
          >
            <Text style={[styles.chipText, g.radius === r && styles.chipTextActive]}>{r} m</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        style={[styles.secondary, !g.fix && styles.disabled]}
        onPress={g.setCenterHere}
        disabled={!g.fix}
        accessibilityRole="button"
      >
        <Text style={styles.secondaryText}>Set store to my current location</Text>
      </Pressable>
      <Text style={styles.coords}>
        Store: {g.center.latitude.toFixed(5)}, {g.center.longitude.toFixed(5)}
      </Text>

      <Text style={styles.label}>Events</Text>
      {g.events.length === 0 ? (
        <Text style={styles.empty}>
          No enter/exit events yet. Walk across the radius edge to trigger one.
        </Text>
      ) : (
        g.events.map((e) => (
          <View key={e.id} style={styles.event}>
            <Text style={[styles.eventType, e.type === 'enter' ? styles.enter : styles.exit]}>
              {e.type === 'enter' ? 'ENTERED' : 'EXITED'}
            </Text>
            <Text style={styles.eventMeta}>
              {formatClock(e.at)} • {formatDistance(e.distance)} from store
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

export default memo(GeofenceDebugBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    padding: 16,
    borderRadius: 20,
    marginBottom: 14,
    // ...cardShadow,
  },
  title: { fontSize: 16, fontWeight: '800', color: colors.ink },
  sub: { fontSize: 12, color: colors.muted, marginTop: 2, marginBottom: 12 },
  primary: {
    backgroundColor: colors.brand,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  stop: { backgroundColor: colors.ink },
  primaryText: { color: colors.white, fontWeight: '800', fontSize: 14 },
  stats: { flexDirection: 'row', marginTop: 14, gap: 8 },
  stat: { flex: 1, backgroundColor: colors.bg, borderRadius: 12, padding: 10 },
  statLabel: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  statValue: { fontSize: 15, fontWeight: '800', color: colors.ink, marginTop: 2 },
  label: { fontSize: 12, fontWeight: '700', color: colors.textSoft, marginTop: 14, marginBottom: 8 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.bg,
  },
  chipActive: { backgroundColor: colors.brand },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.body },
  chipTextActive: { color: colors.white },
  secondary: {
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  disabled: { opacity: 0.4 },
  secondaryText: { fontWeight: '700', fontSize: 13, color: colors.textSoft },
  coords: { fontSize: 11, color: colors.muted, marginTop: 6, textAlign: 'center' },
  empty: { fontSize: 12, color: colors.muted },
  event: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  eventType: { fontSize: 11, fontWeight: '800', width: 62 },
  enter: { color: colors.brandDark },
  exit: { color: colors.danger },
  eventMeta: { fontSize: 12, color: colors.muted },
});
