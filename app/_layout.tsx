import { useFonts } from 'expo-font';
import { Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../constants/theme';
import { loadAccount } from '../lib/account';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/useAuthStore';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const complete = useAuthStore((state) => state.completarRegistro);
  const perfil = useAuthStore((state) => state.perfil);
  const signedOut = useAuthStore((state) => state.signedOut);
  const segments = useSegments();
  const registering = segments.join('/') === 'auth/registro';
  const [authChecked, setAuthChecked] = useState(false);
  const [fontsLoaded] = useFonts({
    Montserrat_400Regular: '/fonts/Montserrat_400Regular.ttf',
    Montserrat_500Medium: '/fonts/Montserrat_500Medium.ttf',
    Montserrat_600SemiBold: '/fonts/Montserrat_600SemiBold.ttf',
    Montserrat_700Bold: '/fonts/Montserrat_700Bold.ttf',
    Montserrat_800ExtraBold: '/fonts/Montserrat_800ExtraBold.ttf',
    MaterialSymbols_400Regular: '/fonts/MaterialSymbols_400Regular.ttf',
    ionicons: '/fonts/Ionicons.ttf',
  });

  useEffect(() => {
    if (fontsLoaded && authChecked) {
      SplashScreen.hideAsync();
    }
  }, [authChecked, fontsLoaded]);

  useEffect(() => {
    if (signedOut || registering || perfil) {
      setAuthChecked(true);
      return;
    }
    let active = true;

    supabase.auth.getSession()
      .then(({ data }) => data.session ? loadAccount().then(({ profile }) => { if (active && profile && !useAuthStore.getState().signedOut) complete(profile); }) : undefined)
      .catch(() => {})
      .finally(() => { if (active) setAuthChecked(true); });

    return () => {
      active = false;
    };
  }, [complete, perfil, registering, signedOut]);

  if (!fontsLoaded || !authChecked) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="liga/[id]"
            options={{
              presentation: 'card',
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen name="reserva/[id]" options={{ presentation: 'card', animation: 'slide_from_right' }} />
          <Stack.Screen name="dirigente/index" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="dirigente/organizacion" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="seguridad/verificacion" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="seguridad/bloqueados" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="admin/moderacion" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="legal/index" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="legal/[doc]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="auth/login" options={{ animation: 'fade' }} />
          <Stack.Screen name="auth/callback" options={{ animation: 'fade' }} />
          <Stack.Screen name="auth/recuperar" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="auth/nueva-clave" options={{ animation: 'fade' }} />
          <Stack.Screen name="auth/registro" options={{ animation: 'slide_from_right' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
