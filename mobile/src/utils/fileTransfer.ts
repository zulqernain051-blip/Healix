import { Platform } from 'react-native';
import { apiClient } from '../api/client';
import { appendMultipartFile } from './multipartForm';

export { appendMultipartFile };

export async function uploadFile(
  endpoint: string,
  asset: { uri: string; name?: string; mimeType?: string },
  fields: Record<string, string> = {}
) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  await appendMultipartFile(form, 'file', asset, 'photo.jpg');
  return apiClient.post(endpoint, form);
}

export async function downloadPrivateFile(endpoint: string, filename: string) {
  const response = await apiClient.fetch(endpoint);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } else {
    const { File, Paths } = await import('expo-file-system');
    const Sharing = await import('expo-sharing');
    if (!(await Sharing.isAvailableAsync())) {
      throw new Error('File sharing is unavailable on this device');
    }
    const file = new File(Paths.cache, filename);
    file.write(new Uint8Array(await response.arrayBuffer()));
    try {
      await Sharing.shareAsync(file.uri);
    } finally {
      if (file.exists) file.delete();
    }
  }
}
