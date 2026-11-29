import { webRequest } from '../store/auth';

export async function openProtectedDoc(fileUrl: string) {
  if (!fileUrl) return;
  let preview: Window | null = null;
  try {
    const parsed = new URL(fileUrl, window.location.origin);
    if (parsed.pathname.startsWith('/api/v1/')) {
      // Open while the click still grants permission to launch a new tab.
      preview = window.open('', '_blank');
      if (preview) preview.opener = null;
      const res = await webRequest(parsed.pathname.slice('/api/v1'.length) + parsed.search);
      if (!res.ok) throw new Error('Unable to load protected document');
      const blobUrl = URL.createObjectURL(await res.blob());
      if (preview && !preview.closed) preview.location.replace(blobUrl);
      else {
        const download = document.createElement('a');
        download.href = blobUrl;
        download.download = 'Healix document';
        download.click();
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
      return;
    }
    window.open(fileUrl, '_blank', 'noopener,noreferrer');
  } catch (e: any) {
    preview?.close();
    alert(e.message || 'Unable to open document');
  }
}

