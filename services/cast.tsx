// Web and other platforms without Google Cast: no button, nothing to send.
export const castSupported = false;

export function CastToScreenButton(_: { tintColor?: string }) {
  return null;
}

export function useCastUrl(_url: string) {}
