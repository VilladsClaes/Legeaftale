import React, { useEffect, useRef } from 'react';
import { CastButton, CastChannel, useCastSession } from 'react-native-google-cast';

/**
 * Casting the day to a Google Nest Hub or Chromecast. The app's receiver is DashCast (app id 84912283, set in
 * app.json), a public Cast receiver that shows a web page; we send it the kitchen-screen page with the plan
 * in the URL. Changing only the fragment re-renders the page there without a reload.
 */
export const castSupported = true;
const DASHCAST_NAMESPACE = 'urn:x-cast:com.madmod.dashcast';

export function CastToScreenButton({ tintColor }: { tintColor?: string }) {
  return <CastButton style={{ width: 28, height: 28, tintColor }} />;
}

export function useCastUrl(url: string) {
  const session = useCastSession();
  const channel = useRef<CastChannel | null>(null);

  useEffect(() => {
    if (!session) {
      channel.current = null;
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        channel.current ??= await session.addChannel(DASHCAST_NAMESPACE);
        if (!cancelled) await channel.current.sendMessage({ url, force: false, reload: false, reload_time: 0 });
      } catch {
        // The screen went away; the next change or a new session tries again.
        channel.current = null;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session, url]);
}
