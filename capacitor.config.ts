import type {CapacitorConfig} from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.cadence.habits',
  appName: 'Cadence',
  webDir: 'dist',
  backgroundColor: '#111318',
  android: {
    allowMixedContent: false,
    backgroundColor: '#111318',
  },
  plugins: {
    LocalNotifications: {
      iconColor: '#A8DAB5',
      sound: 'dewdrop.wav',
    },
  },
};

export default config;
