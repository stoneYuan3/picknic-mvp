import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRef } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { configureZXing } from '@/lib/zxing-setup';

configureZXing();

type BarcodeScannerProps = {
  visible: boolean;
  onScanned: (code: string) => void;
  onCancel: () => void;
  onManual: () => void;
};

const BARCODE = /^[0-9]{8,14}$/;

// Camera view with a barcode frame (spec §6.2 "Scanning"); decodes EAN-13, EAN-8, UPC-A and UPC-E on the phone.
// No photo of the barcode is saved.
export function BarcodeScanner({ visible, onScanned, onCancel, onManual }: BarcodeScannerProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);

  function handleScan(result: BarcodeScanningResult) {
    if (handled.current || !BARCODE.test(result.data)) return;
    handled.current = true;
    onScanned(result.data);
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onShow={() => {
        handled.current = false;
      }}
      onRequestClose={onCancel}>
      <View style={styles.container}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
            onBarcodeScanned={handleScan}
          />
        ) : null}

        <SafeAreaView style={styles.overlay}>
          <ThemedText type="smallBold" style={styles.lightText}>
            Point the camera at the barcode
          </ThemedText>

          {permission?.granted ? (
            <View style={styles.frame} />
          ) : (
            <View style={styles.permission}>
              <ThemedText style={[styles.lightText, styles.center]}>
                Picknic needs the camera to scan the barcode. Nothing is saved.
              </ThemedText>
              <Button title="Allow camera" onPress={requestPermission} />
            </View>
          )}

          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={onManual} hitSlop={8}>
              <ThemedText type="smallBold" style={styles.lightText}>
                Can’t scan? Enter manually
              </ThemedText>
            </Pressable>
            <Button title="Cancel" variant="secondary" onPress={onCancel} />
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.four,
  },
  frame: {
    width: '80%',
    maxWidth: 360,
    aspectRatio: 2,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderRadius: 14,
  },
  permission: {
    gap: Spacing.three,
    alignItems: 'center',
    maxWidth: 320,
  },
  actions: {
    width: '100%',
    maxWidth: 360,
    gap: Spacing.three,
    alignItems: 'center',
  },
  lightText: {
    color: '#FFFFFF',
  },
  center: {
    textAlign: 'center',
  },
});
