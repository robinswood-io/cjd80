import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function useNotificationHandler() {
  const router = useRouter();

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;

    const handleMessage = (event: MessageEvent) => {
      const data: unknown = event.data;
      if (
        typeof data === 'object' &&
        data !== null &&
        !Array.isArray(data) &&
        'type' in data &&
        data.type === 'NOTIFICATION_CLICK' &&
        'targetUrl' in data &&
        typeof data.targetUrl === 'string' &&
        data.targetUrl.length > 0
      ) {
        const targetUrl = data.targetUrl;
        // Extraire pathname et search
        const urlObj = new URL(targetUrl, window.location.origin);
        const pathname = urlObj.pathname;
        const search = urlObj.search;

        // Naviguer
        router.push(pathname + search);

        if (process.env.NODE_ENV === 'development') {
          console.log('[Notification] Navigation vers:', pathname + search);
        }
      }
    };

    navigator.serviceWorker.addEventListener('message', handleMessage);

    // Cleanup pour éviter les memory leaks
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleMessage);
    };
  }, [router]);
}
