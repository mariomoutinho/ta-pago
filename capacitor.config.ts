import type { CapacitorConfig } from '@capacitor/cli';

// O site e o APK legado continuam independentes deste contêiner de testes.
const config: CapacitorConfig = {
  appId: 'br.com.coletivopindorama.tapago',
  appName: 'Tá Pago',
  loggingBehavior: 'none',
  webDir: 'data/capacitor-web',
  android: { path: 'native-capacitor/android', backgroundColor: '#151412', loggingBehavior: 'none' },
  ios: { path: 'native-capacitor/ios', backgroundColor: '#151412', scheme: 'App' },
  server: { hostname: 'localhost', androidScheme: 'https', iosScheme: 'capacitor' },
  plugins: {
    SplashScreen: { launchAutoHide: true, launchShowDuration: 600, backgroundColor: '#151412' },
    Camera: { presentationStyle: 'fullscreen' },
  },
};
export default config;
