import React, {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme';

type IconName = ComponentProps<typeof Feather>['name'];
type InputRef = ComponentRef<typeof TextInput>;
type Mode = 'signin' | 'signup' | 'forgot';
type ResetStep = 'email' | 'verify';
type Field = 'fullName' | 'username' | 'email' | 'code' | 'password' | 'confirmPassword';
type FieldErrors = Partial<Record<Field, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6;
const RESEND_SECONDS = 60;

// Order the fields appear on screen, so the first invalid one gets focus
const FIELD_ORDER: readonly Field[] = [
  'fullName',
  'username',
  'email',
  'code',
  'password',
  'confirmPassword',
];

/* ---------- Validation + friendly error text ---------- */

const emailError = (v: string) =>
  !v
    ? 'Enter your email address.'
    : EMAIL_RE.test(v)
    ? undefined
    : 'Enter a valid email, like name@example.com.';

const passwordError = (v: string) =>
  !v
    ? 'Enter a password.'
    : v.length < MIN_PASSWORD
    ? `Use at least ${MIN_PASSWORD} characters.`
    : undefined;

const isRateLimit = (m: string) => m.includes('rate limit') || m.includes('too many');

function mapSignupError(message: string): { field?: Field; text: string } {
  const m = message.toLowerCase();
  if (m.includes('check_no_profanity')) {
    return { field: 'username', text: 'This username contains restricted words. Please choose another.' };
  }
  if (m.includes('already registered') || m.includes('already exists')) {
    return { field: 'email', text: 'An account with this email already exists. Try signing in instead.' };
  }
  if (m.includes('invalid') && m.includes('email')) {
    return { field: 'email', text: 'Enter a valid email, like name@example.com.' };
  }
  if (m.includes('password')) {
    return { field: 'password', text: message };
  }
  if (m.includes('database error') || (m.includes('username') && m.includes('duplicate'))) {
    // The profile row is created by a database trigger; its usual failure is a taken username
    return { field: 'username', text: "We couldn't use that username. Try a different one." };
  }
  if (isRateLimit(m)) {
    return { text: 'Too many attempts. Please wait a minute and try again.' };
  }
  return { text: message };
}

function friendlySignInError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'Incorrect email or password.';
  if (m.includes('not confirmed')) return 'Please verify your email first. Check your inbox for the link.';
  if (isRateLimit(m)) return 'Too many attempts. Please wait a minute and try again.';
  return message;
}

function friendlySendCodeError(message: string): string {
  const m = message.toLowerCase();
  if (isRateLimit(m)) return 'Please wait a minute before asking for another code.';
  if (m.includes('not authorized')) return "We can't send emails right now. Please contact the store counter.";
  return message;
}

/* ---------- Small pieces ---------- */

function FieldError({ message }: { message: string }) {
  return (
    <View style={styles.fieldError} accessibilityLiveRegion="polite">
      <Feather name="alert-circle" size={12} color={colors.danger} />
      <Text style={styles.fieldErrorText}>{message}</Text>
    </View>
  );
}

interface AuthFieldProps extends Omit<TextInputProps, 'style' | 'onFocus' | 'onBlur'> {
  label: string;
  icon: IconName;
  focused: boolean;
  error?: string;
  hint?: string;
  right?: ReactNode;
  labelRight?: ReactNode;
  inputRef: (r: InputRef | null) => void;
  onFocus: () => void;
  onBlur: () => void;
}

function AuthField({
  label,
  icon,
  focused,
  error,
  hint,
  right,
  labelRight,
  inputRef,
  onFocus,
  onBlur,
  ...input
}: AuthFieldProps) {
  const tint = error ? colors.danger : focused ? colors.brandDark : colors.muted;
  return (
    <View style={styles.fieldGroup}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {labelRight}
      </View>
      <View
        style={[
          styles.inputWrap,
          focused && styles.inputWrapFocused,
          !!error && styles.inputWrapError,
        ]}
      >
        <Feather name={icon} size={17} color={tint} />
        <TextInput
          ref={inputRef}
          style={styles.input}
          placeholderTextColor={colors.muted}
          accessibilityLabel={label}
          onFocus={onFocus}
          onBlur={onBlur}
          {...input}
        />
        {right}
      </View>
      {error ? (
        <FieldError message={error} />
      ) : hint ? (
        <View style={styles.hintRow}>
          <Feather name="info" size={12} color={colors.muted} />
          <Text style={styles.hintText}>{hint}</Text>
        </View>
      ) : null}
    </View>
  );
}

/* ---------- Screen ---------- */

export function LoginScreen() {
  const insets = useSafeAreaInsets(); 
  const { signIn, signUp, sendResetCode, resetPassword } = useAuth();

  const [mode, setMode] = useState<Mode>('signin');
  const [resetStep, setResetStep] = useState<ResetStep>('email');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [code, setCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<Field | null>(null);
  const [resendIn, setResendIn] = useState(0);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const inputs = useRef<Partial<Record<Field, InputRef | null>>>({});
  const bind = (f: Field) => (r: InputRef | null) => {
    inputs.current[f] = r;
  };

  // Resend cooldown
  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  const isForgot = mode === 'forgot';
  const verifying = isForgot && resetStep === 'verify';

  /* ----- field helpers ----- */

  const clearError = (f: Field) =>
    setFieldErrors((prev) => {
      if (!prev[f]) return prev;
      const next = { ...prev };
      delete next[f];
      return next;
    });

  const onChange = (f: Field, set: (v: string) => void) => (t: string) => {
    set(t);
    clearError(f);
  };

  // Show the errors and jump the cursor to the first wrong field
  const failWith = (errs: FieldErrors) => {
    setFieldErrors(errs);
    const first = FIELD_ORDER.find((f) => errs[f]);
    if (first) inputs.current[first]?.focus();
  };

  const focusProps = (f: Field) => ({
    focused: focusedField === f,
    error: fieldErrors[f],
    inputRef: bind(f),
    onFocus: () => setFocusedField(f),
    onBlur: () => setFocusedField((cur) => (cur === f ? null : cur)),
  });

  const switchMode = (next: Mode) => {
    setMode(next);
    setResetStep('email');
    setFieldErrors({});
    setErrorMsg(null);
    setSuccessMsg(null);
    setPassword('');
    setConfirmPassword('');
    setCode('');
  };

  /* ----- sign in / sign up ----- */

  const handleSubmit = async () => {
    if (submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const mail = email.trim();
    const name = fullName.trim();
    const user = username.trim();

    const errs: FieldErrors = {};
    const eErr = emailError(mail);
    if (eErr) errs.email = eErr;

    if (mode === 'signin') {
      if (!password) errs.password = 'Enter your password.';
    } else {
      if (name.length < 2) errs.fullName = 'Enter your full name.';
      if (user.length < 3) errs.username = 'Username must be at least 3 characters.';
      const pErr = passwordError(password);
      if (pErr) errs.password = pErr;
      if (!confirmPassword) errs.confirmPassword = 'Re-enter your password.';
      else if (confirmPassword !== password) errs.confirmPassword = 'Passwords do not match.';
    }
    if (Object.keys(errs).length > 0) return failWith(errs);

    setFieldErrors({});
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        const { error } = await signIn(mail, password);
        if (error) setErrorMsg(friendlySignInError(error.message));
      } else {
        const { error, needsConfirmation } = await signUp(mail, password, name, user);
        if (error) {
          const mapped = mapSignupError(error.message);
          if (mapped.field) {
            const serverErrs: FieldErrors = {};
            serverErrs[mapped.field] = mapped.text;
            failWith(serverErrs);
          } else {
            setErrorMsg(mapped.text);
          }
        } else if (needsConfirmation) {
          switchMode('signin');
          setSuccessMsg('Account created. Please check your email to verify your address.');
        } else {
          setSuccessMsg('Account created. Signing you in…');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  /* ----- forgot password ----- */

  const startForgot = () => {
    setMode('forgot');
    setResetStep('email');
    setFieldErrors({});
    setErrorMsg(null);
    setSuccessMsg(null);
    setPassword('');
    setConfirmPassword('');
    setCode('');
  };

  const sendCode = async () => {
    const mail = email.trim();
    const eErr = emailError(mail);
    if (eErr) return failWith({ email: eErr });

    setFieldErrors({});
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const { error } = await sendResetCode(mail);
      if (error) {
        setErrorMsg(friendlySendCodeError(error.message));
        return;
      }
      setResetStep('verify');
      setResendIn(RESEND_SECONDS);
      setSuccessMsg(
        `If an account exists for ${mail}, a code is on its way. Check your inbox and spam folder.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const confirmReset = async () => {
    if (submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const mail = email.trim();
    const token = code.trim();

    const errs: FieldErrors = {};
    if (!/^\d{6,10}$/.test(token)) errs.code = 'Enter the 6-digit code from your email.';
    const pErr = passwordError(password);
    if (pErr) errs.password = pErr;
    if (!confirmPassword) errs.confirmPassword = 'Re-enter your new password.';
    else if (confirmPassword !== password) errs.confirmPassword = 'Passwords do not match.';
    if (Object.keys(errs).length > 0) return failWith(errs);

    setFieldErrors({});
    setSubmitting(true);
    try {
      const { error } = await resetPassword(mail, token, password);
      if (error) {
        const m = error.message.toLowerCase();
        if (m.includes('expired') || m.includes('invalid') || m.includes('token')) {
          failWith({ code: 'That code is wrong or has expired. Request a new one.' });
        } else if (m.includes('password')) {
          failWith({ password: error.message });
        } else {
          setErrorMsg(error.message);
        }
      } else {
        // The code signs the user in, so the app switches screens on its own
        setSuccessMsg('Password updated. Signing you in…');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resendCode = async () => {
    if (resendIn > 0 || submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const { error } = await sendResetCode(email.trim());
      if (error) setErrorMsg(friendlySendCodeError(error.message));
      else {
        setResendIn(RESEND_SECONDS);
        setSuccessMsg('A new code is on its way.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  /* ----- copy ----- */

  const title =
    mode === 'signin'
      ? 'Sign in to your account'
      : mode === 'signup'
      ? 'Create your account'
      : verifying
      ? 'Enter your code'
      : 'Reset your password';

  const subtitle =
    mode === 'signin'
      ? 'Enter your credentials to place and track pickup orders.'
      : mode === 'signup'
      ? 'Register to place and track pickup orders.'
      : verifying
      ? `We sent a code to ${email.trim()}. Enter it below with your new password.`
      : "Enter your email and we'll send you a code to reset your password.";

  const submitLabel =
    mode === 'signin'
      ? 'Sign In'
      : mode === 'signup'
      ? 'Create Account'
      : verifying
      ? 'Reset Password'
      : 'Send Reset Code';

  const onSubmit = isForgot ? (verifying ? confirmReset : sendCode) : handleSubmit;

  const eyeButton = (
    <Pressable
      onPress={() => setShowPassword((prev) => !prev)}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
    >
      <Feather name={showPassword ? 'eye-off' : 'eye'} size={17} color={colors.muted} />
    </Pressable>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[
        styles.container,
        { paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 16) },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          {/* Brand */}
          <View style={styles.brandRow}>
            <View style={styles.logo}>
              <Feather name="coffee" size={20} color={colors.white} />
            </View>
            <Text style={styles.brandName}>Sweet Brew</Text>
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>

          {/* Tabs (or a way back from the reset flow) */}
          {isForgot ? (
            <Pressable
              style={styles.backRow}
              onPress={() => switchMode('signin')}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Feather name="arrow-left" size={16} color={colors.brandDark} />
              <Text style={styles.backText}>Back to sign in</Text>
            </Pressable>
          ) : (
            <View style={styles.tabs}>
              <Pressable
                style={[styles.tab, mode === 'signin' && styles.tabActive]}
                onPress={() => switchMode('signin')}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === 'signin' }}
              >
                <Text style={[styles.tabText, mode === 'signin' && styles.tabTextActive]}>
                  Sign In
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tab, mode === 'signup' && styles.tabActive]}
                onPress={() => switchMode('signup')}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === 'signup' }}
              >
                <Text style={[styles.tabText, mode === 'signup' && styles.tabTextActive]}>
                  Create Account
                </Text>
              </Pressable>
            </View>
          )}

          {/* Banners (for errors that don't belong to one field) */}
          {errorMsg && (
            <View style={styles.errorBanner}>
              <Feather name="alert-circle" size={16} color={colors.danger} />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}
          {successMsg && (
            <View style={styles.successBanner}>
              <Feather name="check-circle" size={16} color={colors.brandDark} />
              <Text style={styles.successText}>{successMsg}</Text>
            </View>
          )}

          {/* Sign-up fields */}
          {mode === 'signup' && (
            <>
              <AuthField
                label="FULL NAME"
                icon="user"
                placeholder="Juan Dela Cruz"
                value={fullName}
                onChangeText={onChange('fullName', setFullName)}
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                returnKeyType="next"
                {...focusProps('fullName')}
              />
              <AuthField
                label="USERNAME"
                icon="at-sign"
                placeholder="juandelacruz"
                hint="This will be the name written on your cup at pickup."
                value={username}
                onChangeText={onChange('username', (t) =>
                  // Lowercase, letters/numbers/underscores/periods only
                  setUsername(t.toLowerCase().replace(/[^a-z0-9_.]/g, ''))
                )}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                textContentType="username"
                maxLength={24}
                returnKeyType="next"
                right={
                  username.length >= 3 && !fieldErrors.username ? (
                    <Feather name="check" size={15} color={colors.brand} />
                  ) : undefined
                }
                {...focusProps('username')}
              />
            </>
          )}

          {/* Email (hidden once the code has been sent) */}
          {!verifying && (
            <AuthField
              label="EMAIL ADDRESS"
              icon="mail"
              placeholder="name@example.com"
              value={email}
              onChangeText={onChange('email', setEmail)}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              returnKeyType={isForgot ? 'done' : 'next'}
              onSubmitEditing={isForgot ? sendCode : undefined}
              {...focusProps('email')}
            />
          )}

          {/* Reset code */}
          {verifying && (
            <AuthField
              label="CODE FROM YOUR EMAIL"
              icon="key"
              placeholder="123456"
              value={code}
              onChangeText={onChange('code', (t) => setCode(t.replace(/\D/g, '')))}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              maxLength={10}
              returnKeyType="next"
              {...focusProps('code')}
            />
          )}

          {/* Password */}
          {(!isForgot || verifying) && (
            <AuthField
              label={verifying ? 'NEW PASSWORD' : 'PASSWORD'}
              icon="lock"
              placeholder={
                mode === 'signin' ? 'Enter your password' : `At least ${MIN_PASSWORD} characters`
              }
              value={password}
              onChangeText={onChange('password', setPassword)}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              textContentType={mode === 'signin' ? 'password' : 'newPassword'}
              returnKeyType={mode === 'signin' ? 'done' : 'next'}
              onSubmitEditing={mode === 'signin' ? handleSubmit : undefined}
              right={eyeButton}
              labelRight={
                mode === 'signin' ? (
                  <Pressable onPress={startForgot} hitSlop={8} accessibilityRole="button">
                    <Text style={styles.forgotLink}>Forgot password?</Text>
                  </Pressable>
                ) : undefined
              }
              {...focusProps('password')}
            />
          )}

          {/* Confirm password */}
          {(mode === 'signup' || verifying) && (
            <AuthField
              label={verifying ? 'CONFIRM NEW PASSWORD' : 'CONFIRM PASSWORD'}
              icon="lock"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChangeText={onChange('confirmPassword', setConfirmPassword)}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={onSubmit}
              {...focusProps('confirmPassword')}
            />
          )}

          {/* Submit */}
          <Pressable
            style={({ pressed }) => [
              styles.submitBtn,
              submitting && styles.submitBtnDisabled,
              pressed && !submitting && styles.submitBtnPressed,
            ]}
            disabled={submitting}
            onPress={onSubmit}
            accessibilityRole="button"
          >
            {submitting ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.submitBtnText}>{submitLabel}</Text>
            )}
          </Pressable>

          {/* Footer */}
          {verifying ? (
            <View style={styles.footerRow}>
              <Text style={styles.footerPrompt}>Didn't get it?</Text>
              <Pressable onPress={resendCode} disabled={resendIn > 0 || submitting} hitSlop={8}>
                <Text style={[styles.footerAction, resendIn > 0 && styles.footerActionOff]}>
                  {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
                </Text>
              </Pressable>
            </View>
          ) : !isForgot ? (
            <View style={styles.footerRow}>
              <Text style={styles.footerPrompt}>
                {mode === 'signin' ? "Don't have an account?" : 'Already have an account?'}
              </Text>
              <Pressable
                onPress={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
                hitSlop={8}
              >
                <Text style={styles.footerAction}>
                  {mode === 'signin' ? 'Create one' : 'Sign in'}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const RADIUS = 2; // sharp corners everywhere

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.card,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
    paddingVertical: 24,
  },
  content: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },

  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 32,
  },
  logo: {
    width: 36,
    height: 36,
    borderRadius: RADIUS,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: 0.2,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: colors.muted,
    fontWeight: '500',
    marginTop: 6,
    lineHeight: 20,
  },

  tabs: {
    flexDirection: 'row',
    marginTop: 28,
    marginBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabActive: {
    borderBottomColor: colors.brand,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.muted,
  },
  tabTextActive: {
    color: colors.ink,
    fontWeight: '800',
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
    marginBottom: 24,
    alignSelf: 'flex-start',
  },
  backText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.brandDark,
  },

  fieldGroup: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: 0.8,
  },
  forgotLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brandDark,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: RADIUS,
    paddingHorizontal: 12,
    height: 48,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inputWrapFocused: {
    borderColor: colors.brand,
    borderWidth: 1.5,
  },
  inputWrapError: {
    borderColor: colors.danger,
    borderWidth: 1.5,
    backgroundColor: 'rgba(220, 38, 38, 0.04)',
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: colors.ink,
    fontWeight: '500',
    paddingVertical: 0,
  },
  fieldError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  fieldErrorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger,
    lineHeight: 16,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  hintText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: colors.muted,
    lineHeight: 16,
  },

  submitBtn: {
    backgroundColor: colors.brand,
    height: 50,
    borderRadius: RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitBtnPressed: {
    backgroundColor: colors.brandDark,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(220, 38, 38, 0.08)',
    borderLeftWidth: 3,
    borderLeftColor: colors.danger,
    padding: 12,
    borderRadius: RADIUS,
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
    fontWeight: '600',
    flex: 1,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.10)',
    borderLeftWidth: 3,
    borderLeftColor: colors.brand,
    padding: 12,
    borderRadius: RADIUS,
    marginBottom: 16,
    gap: 8,
  },
  successText: {
    fontSize: 12,
    color: colors.brandDark,
    fontWeight: '600',
    flex: 1,
  },

  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    gap: 6,
  },
  footerPrompt: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.muted,
  },
  footerAction: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.brandDark,
  },
  footerActionOff: {
    color: colors.muted,
  },
});