import { Platform } from 'react-native';

/**
 * Appends a local file or web blob URL to FormData in a format accepted by both
 * browser FormData and Expo SDK 58's `expo/fetch` (`convertFormDataAsync`).
 */
export async function appendMultipartFile(
  form: FormData,
  fieldName: string,
  asset: { uri: string; name?: string; mimeType?: string },
  fallbackName = 'upload.bin'
) {
  const name = asset.name || fallbackName;
  const mimeType = asset.mimeType || 'application/octet-stream';

  if (Platform.OS === 'web') {
    const res = await fetch(asset.uri);
    if (!res.ok) throw new Error('Could not read attachment');
    form.append(fieldName, await res.blob(), name);
    return;
  }

  const normalizedUri =
    asset.uri.startsWith('file://') ||
    asset.uri.startsWith('content://') ||
    asset.uri.startsWith('http')
      ? asset.uri
      : `file://${asset.uri}`;

  const { File } = await import('expo-file-system');
  const nativeFile = new File(normalizedUri);
  form.append(fieldName, {
    name,
    type: mimeType,
    bytes: async () => new Uint8Array(await nativeFile.arrayBuffer()),
  } as any);
}
