import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.champions.carrace',
  appName: 'سباق الأبطال',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: true,
  },
  android: {
    backgroundColor: '#12121e',
    allowMixedContent: true,
  },
};

export default config;
