import { Redirect, Slot, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { useHealthAutoSync } from '../components/HealthSync';
import { NavBar } from '../components/NavBar';
import { Loading } from '../components/ui';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../lib/auth';
import { FONT_LINK, IS_DARK } from '../lib/theme';
import { injectWebChrome } from '../lib/webStyles';

function Gate() {
  const { session, loading } = useAuth();
  const path = usePathname();

  useHealthAutoSync(!!session);
  useEffect(() => {
    if (Platform.OS === 'web') document.body.classList.toggle('kk-login', path === '/login');
  }, [path]);

  if (loading) return <Loading />;
  // /nouveau-mot-de-passe reste ouvert sans session : il explique qu'un lien a expiré
  // /questionnaire est public : on le partage à des gens qui n'ont pas de compte
  if (!session && path !== '/login' && path !== '/nouveau-mot-de-passe' && path !== '/questionnaire') return <Redirect href="/login" />;
  if (session && path === '/login') return <Redirect href="/" />;

  return (
    <View style={{ flex: 1 }}>
      <Slot />
      {session && path !== '/questionnaire' ? <NavBar /> : null}
    </View>
  );
}

export default function RootLayout() {
  // Polices de la DA (web)
  useEffect(() => {
    if (Platform.OS !== 'web' || document.getElementById('kk-fonts')) return;
    const l = document.createElement('link');
    l.id = 'kk-fonts'; l.rel = 'stylesheet'; l.href = FONT_LINK;
    document.head.appendChild(l);
    document.title = 'Go Ippo';
    injectWebChrome();
  }, []);

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <View style={{ flex: 1, backgroundColor: 'transparent' }}>
          <StatusBar style={IS_DARK ? 'light' : 'dark'} />
          <Gate />
        </View>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
