import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, KeyboardAvoidingView, Platform, ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { colors, radius, spacing } from '../../theme';
import CantorWordmark from '../../components/CantorWordmark';

// ─── Tab constants ────────────────────────────────────────────────────────────
const TAB_PHONE = 'phone';
const TAB_EMAIL = 'email';

// ─── Google colour mark ───────────────────────────────────────────────────────
function GoogleMark() {
  return (
    <View style={gm.wrap}>
      <View style={[gm.quad, { top: 0, left: 0,  backgroundColor: '#4285F4', borderTopLeftRadius: 10 }]} />
      <View style={[gm.quad, { top: 0, right: 0, backgroundColor: '#EA4335', borderTopRightRadius: 10 }]} />
      <View style={[gm.quad, { bottom: 0, right: 0, backgroundColor: '#34A853', borderBottomRightRadius: 10 }]} />
      <View style={[gm.quad, { bottom: 0, left: 0,  backgroundColor: '#FBBC05', borderBottomLeftRadius: 10 }]} />
      <View style={gm.center} />
    </View>
  );
}
const gm = StyleSheet.create({
  wrap:   { width: 20, height: 20, position: 'relative' },
  quad:   { position: 'absolute', width: 10, height: 10 },
  center: { position: 'absolute', top: 4, left: 4, width: 12, height: 12, backgroundColor: colors.surface, borderRadius: 6 },
});

// ─── Phone + PIN tab ──────────────────────────────────────────────────────────
function PhoneTab({ onSuccess }) {
  const [phone, setPhone]           = useState('');
  const [pin, setPin]               = useState('');
  const [showPin, setShowPin]       = useState(false);
  const [showHint, setShowHint]     = useState(false);
  const [loading, setLoading]       = useState(false);
  const [errors, setErrors]         = useState({});
  const { loginWithPhone }          = useAuth();

  const validate = () => {
    const e = {};
    const digits = phone.replace(/\D/g, '');
    if (digits.length !== 9) e.phone = 'Enter your 9-digit Kenyan number (after +254).';
    if (pin.length < 4)      e.pin   = 'Enter your 4–6 digit PIN.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSignIn = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await loginWithPhone(`+254${phone.replace(/\D/g, '')}`, pin);
      onSuccess();
    } catch (err) {
      const msg =
        err.code === 'auth/phone-not-found'  ? 'Number not registered. Ask your landlord to add it under Workers.' :
        err.code === 'auth/wrong-pin'        ? 'Incorrect PIN. Ask your landlord or manager to reset it under Workers.' :
        err.code === 'auth/account-inactive' ? err.message :
        err.message || 'Sign-in failed. Try again.';
      Alert.alert('Sign In Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View>
      <View style={s.authCopy}>
        <Text style={s.authHeading}>Welcome back</Text>
        <Text style={s.authSub}>Use the phone number and PIN registered by your landlord.</Text>
      </View>

      {/* Phone field */}
      <Text style={s.label}>Phone number</Text>
      <View style={[s.phoneWrap, errors.phone && s.fieldErr]}>
        <View style={s.prefix}><Text style={s.prefixText}>+254</Text></View>
        <TextInput
          style={s.phoneInput}
          value={phone}
          onChangeText={t => { setPhone(t); setErrors(p => ({ ...p, phone: null })); }}
          placeholder="712 345 678"
          placeholderTextColor={colors.textMuted}
          keyboardType="phone-pad"
          maxLength={11}
          autoComplete="tel-national"
        />
      </View>
      {errors.phone ? <Text style={s.errText}>{errors.phone}</Text> : null}

      {/* PIN field */}
      <View style={s.pinLabelRow}>
        <Text style={s.label}>PIN</Text>
        <TouchableOpacity onPress={() => setShowHint(v => !v)} hitSlop={8}>
          <Text style={s.forgotLink}>Forgot PIN?</Text>
        </TouchableOpacity>
      </View>
      <View style={[s.inputWrap, errors.pin && s.fieldErr]}>
        <TextInput
          style={s.input}
          value={pin}
          onChangeText={t => { setPin(t.replace(/\D/g, '').slice(0, 6)); setErrors(p => ({ ...p, pin: null })); }}
          placeholder="Enter 4–6 digit PIN"
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          secureTextEntry={!showPin}
          maxLength={6}
        />
        <TouchableOpacity onPress={() => setShowPin(v => !v)} hitSlop={10}>
          <Feather name={showPin ? 'eye-off' : 'eye'} size={16} color={colors.textMuted} />
        </TouchableOpacity>
      </View>
      {errors.pin ? <Text style={s.errText}>{errors.pin}</Text> : null}

      {showHint && (
        <View style={s.inlineHint}>
          <Feather name="info" size={13} color={colors.warningMid} />
          <Text style={s.hintText}>
            Ask your landlord or manager to reset your PIN under Workers.
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={[s.primaryBtn, loading && s.btnDisabled]}
        onPress={handleSignIn}
        disabled={loading}
        activeOpacity={0.8}
      >
        {loading
          ? <ActivityIndicator color="#fff" size="small" />
          : <>
              <Text style={s.primaryBtnText}>Sign In</Text>
              <Feather name="arrow-right" size={18} color="#fff" />
            </>
        }
      </TouchableOpacity>
    </View>
  );
}

// ─── Email + Password tab ─────────────────────────────────────────────────────
function EmailTab({ navigation, onSuccess }) {
  const [email, setEmail]           = useState('');
  const [password, setPassword]     = useState('');
  const [showPw, setShowPw]         = useState(false);
  const [loading, setLoading]       = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errors, setErrors]         = useState({});
  const [forgotView, setForgotView] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent]   = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const { login, googleSignIn, resetPassword } = useAuth();

  const validate = () => {
    const e = {};
    if (!email.trim())                        e.email    = 'Email is required.';
    else if (!/\S+@\S+\.\S+/.test(email))    e.email    = 'Enter a valid email address.';
    if (!password)                            e.password = 'Password is required.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSignIn = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      onSuccess();
    } catch (err) {
      const msg =
        err.code === 'auth/invalid-credential' ? 'Incorrect email or password.' :
        err.code === 'auth/account-inactive'   ? err.message :
        err.message || 'Sign-in failed. Try again.';
      Alert.alert('Sign In Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async () => {
    if (!forgotEmail.trim() || !/\S+@\S+\.\S+/.test(forgotEmail)) {
      Alert.alert('Invalid Email', 'Enter a valid email address.');
      return;
    }
    setForgotLoading(true);
    try {
      await resetPassword(forgotEmail.trim().toLowerCase());
      setForgotSent(true);
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not send reset email.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleGoogle = async () => {
    setGoogleLoading(true);
    try {
      await googleSignIn();
      onSuccess();
    } catch (err) {
      if (err.code !== 'SIGN_IN_CANCELLED') {
        Alert.alert('Google Sign-In Failed', err.message);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  if (forgotView) {
    return (
      <View>
        <TouchableOpacity style={s.backLink} onPress={() => { setForgotView(false); setForgotSent(false); }}>
          <Feather name="arrow-left" size={14} color={colors.emerald} />
          <Text style={s.backLinkText}>Back to sign in</Text>
        </TouchableOpacity>
        <View style={s.authCopy}>
          <Text style={s.authHeading}>Reset your password</Text>
          <Text style={s.authSub}>{"Enter your linked email and we'll send a secure reset link."}</Text>
        </View>
        <Text style={s.label}>Email address</Text>
        <TextInput
          style={s.textField}
          value={forgotEmail}
          onChangeText={setForgotEmail}
          placeholder="you@company.com"
          placeholderTextColor={colors.textMuted}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {forgotSent ? (
          <View style={[s.inlineHint, s.inlineSuccess]}>
            <Feather name="check-circle" size={13} color={colors.successMid} />
            <Text style={[s.hintText, { color: colors.success }]}>
              Reset link sent. Check your email for the next step.
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            style={[s.primaryBtn, forgotLoading && s.btnDisabled]}
            onPress={handleForgot}
            disabled={forgotLoading}
            activeOpacity={0.8}
          >
            {forgotLoading
              ? <ActivityIndicator color="#fff" size="small" />
              : <>
                  <Text style={s.primaryBtnText}>Send Reset Link</Text>
                  <Feather name="arrow-right" size={18} color="#fff" />
                </>
            }
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View>
      <View style={s.authCopy}>
        <Text style={s.authHeading}>Sign in with email</Text>
        <Text style={s.authSub}>For landlords, managers, and caretakers with a linked email.</Text>
      </View>

      {/* Email */}
      <Text style={s.label}>Email address</Text>
      <TextInput
        style={[s.textField, errors.email && s.fieldErr]}
        value={email}
        onChangeText={t => { setEmail(t); setErrors(p => ({ ...p, email: null })); }}
        placeholder="you@company.com"
        placeholderTextColor={colors.textMuted}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {errors.email ? <Text style={s.errText}>{errors.email}</Text> : null}

      {/* Password */}
      <View style={s.pwLabelRow}>
        <Text style={s.label}>Password</Text>
        <TouchableOpacity onPress={() => { setForgotView(true); setForgotEmail(email); }} hitSlop={8}>
          <Text style={s.forgotLink}>Forgot password?</Text>
        </TouchableOpacity>
      </View>
      <View style={[s.inputWrap, errors.password && s.fieldErr]}>
        <TextInput
          style={s.input}
          value={password}
          onChangeText={t => { setPassword(t); setErrors(p => ({ ...p, password: null })); }}
          placeholder="Enter your password"
          placeholderTextColor={colors.textMuted}
          secureTextEntry={!showPw}
        />
        <TouchableOpacity onPress={() => setShowPw(v => !v)} hitSlop={10}>
          <Feather name={showPw ? 'eye-off' : 'eye'} size={16} color={colors.textMuted} />
        </TouchableOpacity>
      </View>
      {errors.password ? <Text style={s.errText}>{errors.password}</Text> : null}

      <TouchableOpacity
        style={[s.primaryBtn, (loading || googleLoading) && s.btnDisabled]}
        onPress={handleSignIn}
        disabled={loading || googleLoading}
        activeOpacity={0.8}
      >
        {loading
          ? <ActivityIndicator color="#fff" size="small" />
          : <>
              <Text style={s.primaryBtnText}>Sign In</Text>
              <Feather name="arrow-right" size={18} color="#fff" />
            </>
        }
      </TouchableOpacity>

      <View style={s.dividerRow}>
        <View style={s.dividerLine} />
        <Text style={s.dividerText}>OR</Text>
        <View style={s.dividerLine} />
      </View>

      <TouchableOpacity
        style={[s.googleBtn, (loading || googleLoading) && s.btnDisabled]}
        onPress={handleGoogle}
        disabled={loading || googleLoading}
        activeOpacity={0.8}
      >
        <GoogleMark />
        <Text style={s.googleBtnText}>
          {googleLoading ? 'Connecting...' : 'Continue with Google'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Main LoginScreen ─────────────────────────────────────────────────────────
export default function LoginScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState(TAB_PHONE);
  const handleSuccess = () => {
    // AppNavigator observes auth state; navigation happens automatically.
    // Nothing to do here — kept as a no-op callback for the tab components.
  };

  return (
    <KeyboardAvoidingView
      style={s.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[s.scroll, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={s.header}>
          <CantorWordmark compact width={148} />
          <Text style={s.headerSub}>{'Landlord Oversight & Property Operations'}</Text>
        </View>

        {/* Auth card */}
        <View style={s.card}>
          {/* Tab switcher */}
          <View style={s.tabs}>
            <TouchableOpacity
              style={[s.tab, tab === TAB_PHONE && s.tabActive]}
              onPress={() => setTab(TAB_PHONE)}
              activeOpacity={0.7}
            >
              <Text style={[s.tabLabel, tab === TAB_PHONE && s.tabLabelActive]}>
                Phone Number
              </Text>
              <Text style={[s.tabSub, tab === TAB_PHONE && s.tabSubActive]}>
                Caretakers
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.tab, tab === TAB_EMAIL && s.tabActive]}
              onPress={() => setTab(TAB_EMAIL)}
              activeOpacity={0.7}
            >
              <Text style={[s.tabLabel, tab === TAB_EMAIL && s.tabLabelActive]}>
                Email
              </Text>
              <Text style={[s.tabSub, tab === TAB_EMAIL && s.tabSubActive]}>
                {'Landlords & managers'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Tab content */}
          <View style={s.tabContent}>
            {tab === TAB_PHONE
              ? <PhoneTab onSuccess={handleSuccess} />
              : <EmailTab navigation={navigation} onSuccess={handleSuccess} />
            }
          </View>
        </View>

        {/* Footer hint */}
        <Text style={s.footerHint}>
          Added by your landlord?{' '}
          <Text style={s.footerHintBold}>
            Sign in with your registered phone number or email.
          </Text>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root:  { flex: 1, backgroundColor: '#0D6E4F' },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.md },

  // Header
  header:    { alignItems: 'center', marginBottom: 28, gap: 10 },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.75)', fontWeight: '500', textAlign: 'center' },

  // Card
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    overflow: 'hidden',
    marginBottom: 20,
  },

  // Tabs
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border },
  tab: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 2,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: '#0D6E4F' },
  tabLabel:  { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  tabLabelActive: { color: '#0D6E4F' },
  tabSub:    { fontSize: 11, color: colors.textMuted },
  tabSubActive: { color: '#0D6E4F' },

  // Tab content
  tabContent: { padding: spacing.md, paddingTop: 20 },

  // Auth copy
  authCopy:    { marginBottom: 18 },
  authHeading: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 4 },
  authSub:     { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },

  // Form elements
  label: { fontSize: 12, fontWeight: '600', color: colors.textSecondary, marginBottom: 5 },
  pinLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  pwLabelRow:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5, marginTop: 10 },

  phoneWrap: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.inputBg,
    marginBottom: 4,
    overflow: 'hidden',
    minHeight: 50,
  },
  prefix: {
    paddingHorizontal: 12,
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  prefixText: { fontSize: 14, fontWeight: '600', color: colors.text },
  phoneInput: { flex: 1, fontSize: 15, color: colors.text, paddingHorizontal: 12, paddingVertical: 12 },

  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.inputBg,
    paddingHorizontal: 12,
    minHeight: 50,
    marginBottom: 4,
  },
  input: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 12 },

  textField: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.inputBg,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
    minHeight: 50,
    marginBottom: 4,
  },

  fieldErr: { borderColor: colors.dangerMid },
  errText:  { fontSize: 11.5, color: colors.dangerMid, marginBottom: 8 },

  forgotLink: { fontSize: 13, color: '#0D6E4F', fontWeight: '600' },

  inlineHint: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.warningBg,
    borderRadius: radius.sm,
    padding: 10,
    marginTop: 8,
    marginBottom: 4,
    alignItems: 'flex-start',
  },
  inlineSuccess: { backgroundColor: colors.successBg },
  hintText: { flex: 1, fontSize: 13, color: colors.warningMid, lineHeight: 18 },

  primaryBtn: {
    flexDirection: 'row',
    backgroundColor: '#0D6E4F',
    borderRadius: radius.sm,
    paddingVertical: 15,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  btnDisabled: { opacity: 0.6 },

  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 16, gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },

  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: 13,
    minHeight: 50,
    gap: 10,
    backgroundColor: colors.surface,
  },
  googleBtnText: { fontSize: 14, fontWeight: '600', color: colors.text },

  backLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 },
  backLinkText: { fontSize: 13, color: '#0D6E4F', fontWeight: '600' },

  // Footer
  footerHint: { textAlign: 'center', fontSize: 12.5, color: 'rgba(255,255,255,0.65)', lineHeight: 18 },
  footerHintBold: { fontWeight: '700', color: 'rgba(255,255,255,0.80)' },
});
