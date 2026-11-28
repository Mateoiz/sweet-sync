import React, { memo, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { colors, radius } from '../theme';
import { formatBirthday, isValidBirthday } from '../utils/birthday';

const PHONE_RE = /^(\+63|0)9\d{9}$/;

interface FieldProps extends TextInputProps {
  label: string;
  hint?: string;
}

function Field({ label, hint, ...input }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        placeholderTextColor={colors.mutedLight}
        accessibilityLabel={label}
        {...input}
      />
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

interface Props {
  visible: boolean;
  onClose: () => void;
}

function EditProfileSheetBase({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { profile, updateProfile } = useAuth();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthDay, setBirthDay] = useState('');
  const savedBirthday =
    profile?.birthMonth != null && profile?.birthDay != null
      ? formatBirthday(profile.birthMonth, profile.birthDay)
      : null;
  const birthdayLocked = savedBirthday !== null;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Start from the saved values every time the sheet opens
  useEffect(() => {
    if (!visible) return;
    setFullName(profile?.fullName ?? '');
    setUsername(profile?.username ?? '');
    setPhone(profile?.phone ?? '');
    setBirthMonth('');
    setBirthDay('');
    setError(null);
  }, [visible, profile?.fullName, profile?.username, profile?.phone]);

  const save = async () => {
    if (saving) return;
    const name = fullName.trim();
    const mobile = phone.replace(/[\s-]/g, '');

    if (!name) {
      setError('Please enter your name.');
      return;
    }
    if (mobile && !PHONE_RE.test(mobile)) {
      setError('Enter a valid PH mobile number, like 09171234567.');
      return;
    }

    let month: number | null = null;
    let day: number | null = null;
    if (!birthdayLocked && (birthMonth || birthDay)) {
      month = Number(birthMonth);
      day = Number(birthDay);
      if (!isValidBirthday(month, day)) {
        setError('Enter a real birthday, like month 3 and day 14.');
        return;
      }
    }

    setSaving(true);
    setError(null);
    const { error: err } = await updateProfile({
      fullName: name,
      username: username.trim(),
      phone: mobile,
      birthMonth: month,
      birthDay: day,
    });
    setSaving(false);

    if (err) setError(err);
    else onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />

        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <Text style={styles.title}>Edit profile</Text>

          <Field
            label="Full name"
            hint="This is the name the barista calls out."
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
            maxLength={60}
          />
          <Field
            label="Username (optional)"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={30}
          />
          <Field
            label="Mobile number (optional)"
            hint="Used if we need to reach you about an order."
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="09171234567"
            maxLength={13}
          />

          {birthdayLocked ? (
            <View style={styles.field}>
              <Text style={styles.label}>Birthday</Text>
              <Text style={styles.lockedValue}>{savedBirthday}</Text>
              <Text style={styles.hint}>
                Birthdays can't be changed once saved. Contact support if it's wrong.
              </Text>
            </View>
          ) : (
            <View style={styles.field}>
              <Text style={styles.label}>Birthday (optional)</Text>
              <View style={styles.birthRow}>
                <TextInput
                  style={[styles.input, styles.birthInput]}
                  placeholder="MM"
                  placeholderTextColor={colors.mutedLight}
                  accessibilityLabel="Birth month"
                  keyboardType="number-pad"
                  maxLength={2}
                  value={birthMonth}
                  onChangeText={(t) => setBirthMonth(t.replace(/\D/g, ''))}
                />
                <TextInput
                  style={[styles.input, styles.birthInput]}
                  placeholder="DD"
                  placeholderTextColor={colors.mutedLight}
                  accessibilityLabel="Birth day"
                  keyboardType="number-pad"
                  maxLength={2}
                  value={birthDay}
                  onChangeText={(t) => setBirthDay(t.replace(/\D/g, ''))}
                />
              </View>
              <Text style={styles.hint}>
                Month and day only. We'll surprise you on your day. You can only set this once.
              </Text>
            </View>
          )}

          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <View style={styles.actions}>
            <Pressable
              style={[styles.btn, styles.cancelBtn]}
              onPress={onClose}
              disabled={saving}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.btn,
                styles.saveBtn,
                (pressed || saving) && styles.dim,
              ]}
              onPress={save}
              disabled={saving}
              accessibilityRole="button"
            >
              {saving ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.saveText}>Save</Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default memo(EditProfileSheetBase);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(43, 27, 18, 0.45)',
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.3,
    marginBottom: 16,
  },
  field: {
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.muted,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
  },
  hint: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 6,
  },
  birthRow: {
    flexDirection: 'row',
    gap: 10,
  },
  birthInput: {
    flex: 1,
    textAlign: 'center',
  },
  lockedValue: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  errorBox: {
    backgroundColor: colors.closedBg,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.closedText,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  btn: {
    flex: 1,
    height: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    backgroundColor: colors.bg,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.body,
  },
  saveBtn: {
    backgroundColor: colors.brand,
  },
  saveText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.white,
  },
  dim: {
    opacity: 0.85,
  },
});