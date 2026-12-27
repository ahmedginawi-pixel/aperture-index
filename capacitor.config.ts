import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.apertureindex.photocompetitions',
  appName: 'Aperture Index',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    backgroundColor: '#f6f7f9',
    preferredContentMode: 'mobile',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#1d4ed8',
      sound: 'default',
    },
  },
};

export default config;
