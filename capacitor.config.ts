import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.meanfan.orbitweather',
  appName: '星际天气',
  webDir: 'native-dist',
  backgroundColor: '#070a11',
  ios: { contentInset: 'never' },
  android: { allowMixedContent: false },
  // MainActivity sends safe areas directly to the controls on every Android WebView.
  plugins: { SystemBars: { style: 'DARK', insetsHandling: 'disable' } },
}

export default config
