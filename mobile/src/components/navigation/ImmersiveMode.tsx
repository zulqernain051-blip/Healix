import { StatusBar } from 'expo-status-bar';

/**
 * Keeps the system status bar (time, battery, signal) visible with light icons
 * over Healix's Top Blue clinical headers across Android, iOS, and Web.
 */
export function ImmersiveMode() {
  return <StatusBar style="light" hidden={false} />;
}
