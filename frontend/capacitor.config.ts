import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.remat.app',
  appName: 'ReMat',
  webDir: 'dist',
  plugins: {
    Camera: {
      // Android camera optimizations
      androidxActivityVersion: '1.7.0',
    },
    BarcodeScanner: {
      // Supported barcode formats (QR codes)
      targetedFormats: ['QR_CODE'],
      // Use Google Play Services (recommended)
      googleBarcodeScannerModuleInstallState: 1,
      googleBarcodeScannerModuleInstallProgressMin: 0,
      googleBarcodeScannerModuleInstallProgressMax: 100,
    }
  }
};

export default config;
