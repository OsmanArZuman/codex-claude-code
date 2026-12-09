import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.osmanarzuman.agentacademy',
  appName: 'Agent Academy',
  webDir: 'dist',
  plugins: { SystemBars: { initialViewportFit: 'cover' } },
  android: {
    allowMixedContent: false,
  },
}

export default config
