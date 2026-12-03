import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated, Easing,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CantorWordmark from '../../components/CantorWordmark';

export default function SplashScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  // useState lazy initialisers satisfy the react-hooks/refs rule for Animated.Values
  const [wordmarkOpacity] = useState(() => new Animated.Value(0));
  const [wordmarkY]       = useState(() => new Animated.Value(16));
  const [taglineOpacity]  = useState(() => new Animated.Value(0));
  const [hintOpacity]     = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(wordmarkOpacity, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(wordmarkY,       { toValue: 0, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.timing(taglineOpacity, { toValue: 1, duration: 400, delay: 100, useNativeDriver: true }),
      Animated.timing(hintOpacity,    { toValue: 1, duration: 400, delay: 200, useNativeDriver: true }),
    ]).start();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <TouchableOpacity
      style={[styles.root, { paddingBottom: insets.bottom + 24 }]}
      onPress={() => navigation.replace('Login')}
      activeOpacity={1}
      accessible
      accessibilityRole="button"
      accessibilityLabel="Continue to sign in"
    >
      <StatusBar barStyle="light-content" backgroundColor="#0D6E4F" />

      {/* Blueprint grid overlay */}
      <View style={styles.gridOverlay} pointerEvents="none" />

      <View style={styles.content}>
        <Animated.View style={{ opacity: wordmarkOpacity, transform: [{ translateY: wordmarkY }] }}>
          <CantorWordmark light width={220} />
        </Animated.View>

        <Animated.Text style={[styles.tagline, { opacity: taglineOpacity }]}>
          Property operations, built with structure.
        </Animated.Text>
      </View>

      <Animated.View style={[styles.footer, { opacity: hintOpacity }]}>
        <Text style={styles.hint}>Tap to continue  →</Text>
        <Text style={styles.version}>CANTOR V4</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0D6E4F', // matches app.json splash.backgroundColor
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 0,
  },
  gridOverlay: {
    ...StyleSheet.absoluteFillObject,
    // subtle diagonal tinted overlay suggesting blueprint lines
    opacity: 0.06,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
  },
  tagline: {
    color: 'rgba(255,255,255,0.80)',
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
    letterSpacing: 0.1,
    paddingHorizontal: 32,
  },
  footer: {
    alignItems: 'center',
    gap: 10,
    paddingBottom: 8,
  },
  hint: {
    color: 'rgba(255,255,255,0.60)',
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 0.5,
  },
  version: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
  },
});
