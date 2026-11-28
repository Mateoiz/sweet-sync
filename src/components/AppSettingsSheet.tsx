import React, { memo } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';
import { useGeofenceContext } from '../context/GeofenceContext';
import { colors } from '../theme';
import Sheet from './Sheet';
import { SettingsGroup, SettingsRow } from './SettingsRow';

// Flip to true once push notifications (expo-notifications) are wired up.
const NOTIFICATIONS_READY = false;

function locationValue(status: string): string {
  switch (status) {
    case 'watching':
      return 'On';
    case 'denied':
      return 'Off';
    case 'error':
      return 'Unavailable';
    default:
      return 'Checking…';
  }
}

interface Props {
  visible: boolean;
  onClose: () => void;
}

function AppSettingsSheetBase({ visible, onClose }: Props) {
  const { status } = useGeofenceContext();
  const openDeviceSettings = () => Linking.openSettings();

  return (
    <Sheet visible={visible} title="App settings" onClose={onClose}>
      <SettingsGroup>
        <SettingsRow
          icon="map-pin"
          label="Location access"
          caption="Checks your pickup zone and alerts the barista when you arrive"
          value={locationValue(status)}
          onPress={openDeviceSettings}
        />
        <SettingsRow
          icon="bell"
          label="Notifications"
          caption="Get told when your order is ready"
          value={NOTIFICATIONS_READY ? undefined : 'Coming soon'}
          onPress={NOTIFICATIONS_READY ? openDeviceSettings : undefined}
          last
        />
      </SettingsGroup>

      {status === 'denied' ? (
        <Text style={[styles.hint, styles.warn]}>
          Location is off, so pickup orders are unavailable until you turn it on.
        </Text>
      ) : (
        <Text style={styles.hint}>Tap a setting to change it in your device settings.</Text>
      )}
    </Sheet>
  );
}

export default memo(AppSettingsSheetBase);

const styles = StyleSheet.create({
  hint: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 17,
    marginTop: 12,
  },
  warn: {
    color: colors.closedText,
    fontWeight: '600',
  },
});