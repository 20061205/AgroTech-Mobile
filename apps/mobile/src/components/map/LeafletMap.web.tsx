import { createElement, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { createStyles, useTheme } from '@/theme';

import { leafletHtml, type MapState } from './leaflet-html';
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM, type MapArea, type MapPoint } from './types';

type Props = {
  area?: MapArea | null;
  marker?: MapPoint | null;
  interactive?: boolean;
  onPick?: (point: MapPoint) => void;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
};

type Status = 'loading' | 'ready' | 'error';

type IframeHandle = {
  contentWindow?: {
    postMessage: (message: unknown, targetOrigin: string) => void;
  } | null;
};

/** Web Leaflet map rendered inside a sandboxed iframe without importing native WebView. */
export function LeafletMap(props: Props) {
  const t = useTheme();
  return <LeafletMapWeb key={t.scheme} {...props} />;
}

function LeafletMapWeb({ area = null, marker = null, interactive = true, onPick, accessibilityLabel, style }: Props) {
  const s = useStyles();
  const t = useTheme();
  const iframeRef = useRef<IframeHandle | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const stateJson = JSON.stringify({ area, marker } satisfies MapState);
  const lastSent = useRef(stateJson);

  const [html] = useState(() =>
    leafletHtml({
      state: { area, marker },
      center: DEFAULT_MAP_CENTER,
      zoom: DEFAULT_MAP_ZOOM,
      interactive,
      pickable: !!onPick,
      colors: { accent: t.colors.primary, background: t.colors.surfaceMuted },
    }),
  );

  useEffect(() => {
    const win = globalThis as unknown as {
      addEventListener?: (type: string, listener: (event: { source?: unknown; data?: unknown }) => void) => void;
      removeEventListener?: (type: string, listener: (event: { source?: unknown; data?: unknown }) => void) => void;
    };
    const onMessage = (event: { source?: unknown; data?: unknown }) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const packet = event.data as { source?: string; payload?: { type?: string; lat?: unknown; lng?: unknown } } | undefined;
      if (!packet || packet.source !== 'agro-map' || !packet.payload) return;
      const { type, lat, lng } = packet.payload;
      if (type === 'ready') setStatus('ready');
      else if (type === 'error') setStatus('error');
      else if (type === 'pick' && typeof lat === 'number' && typeof lng === 'number' && onPick) {
        const point = { lat, lng };
        lastSent.current = JSON.stringify({ area, marker: point });
        onPick(point);
      }
    };
    win.addEventListener?.('message', onMessage);
    return () => win.removeEventListener?.('message', onMessage);
  }, [area, onPick]);

  useEffect(() => {
    if (status !== 'ready' || lastSent.current === stateJson) return;
    lastSent.current = stateJson;
    iframeRef.current?.contentWindow?.postMessage(
      { source: 'agro-map-host', state: JSON.parse(stateJson), refit: !onPick },
      '*',
    );
  }, [status, stateJson, onPick]);

  return (
    <View style={[s.root, style]} accessible accessibilityLabel={accessibilityLabel}>
      {createElement('iframe', {
        ref: iframeRef,
        srcDoc: html,
        title: accessibilityLabel,
        sandbox: 'allow-scripts',
        style: { border: 0, width: '100%', height: '100%', display: 'block' },
      })}
      {status === 'loading' && (
        <View style={s.overlay} pointerEvents="none">
          <ActivityIndicator color={t.colors.primary} />
        </View>
      )}
      {status === 'error' && (
        <View style={s.overlay} pointerEvents="none">
          <AppText variant="muted" style={s.error}>The map could not load. Check your internet connection.</AppText>
        </View>
      )}
    </View>
  );
}

const useStyles = createStyles(t => ({
  root: { overflow: 'hidden', borderRadius: t.radius.lg, backgroundColor: t.colors.surfaceMuted },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: t.spacing.lg,
    backgroundColor: t.colors.surfaceMuted,
  },
  error: { textAlign: 'center' },
}));
