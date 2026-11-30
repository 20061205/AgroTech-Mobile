import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { AppText } from '@/components/ui/AppText';
import { createStyles, useTheme } from '@/theme';

import { leafletHtml, scriptJson, type MapState } from './leaflet-html';
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM, type MapArea, type MapPoint } from './types';

type Props = {
  /** Privacy circle to draw. */
  area?: MapArea | null;
  /** Pin to draw. */
  marker?: MapPoint | null;
  /** Allow pan and zoom. Turn off for previews inside sheets or scroll views. */
  interactive?: boolean;
  /** Enables tap/drag to place a pin. */
  onPick?: (point: MapPoint) => void;
  /** Describes the map for screen readers (the map itself is not accessible). */
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
};

type Status = 'loading' | 'ready' | 'error';

/** Leaflet map rendered in a WebView with OpenStreetMap-compatible tiles. Needs an internet connection. */
export function LeafletMap(props: Props) {
  const t = useTheme();
  // The page bakes in theme colours, so rebuild it when the colour scheme changes.
  return <LeafletMapView key={t.scheme} {...props} />;
}

function LeafletMapView({ area = null, marker = null, interactive = true, onPick, accessibilityLabel, style }: Props) {
  const s = useStyles();
  const t = useTheme();
  // `object` works around the library default `P = undefined`, which TypeScript 6 reduces to `never` props.
  const webView = useRef<WebView<object>>(null);
  const [status, setStatus] = useState<Status>('loading');
  const stateJson = JSON.stringify({ area, marker } satisfies MapState);
  const lastSent = useRef(stateJson);

  // Build the page once: later changes are pushed into it, so picking a pin does not reload the map.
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
    if (status !== 'ready' || lastSent.current === stateJson) return;
    lastSent.current = stateJson;
    webView.current?.injectJavaScript(`window.agroMap && window.agroMap.setState(${scriptJson(JSON.parse(stateJson))}, ${onPick ? 'false' : 'true'}); true;`);
  }, [status, stateJson, onPick]);

  function handleMessage(event: WebViewMessageEvent) {
    let message: { type?: string; lat?: unknown; lng?: unknown };
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (message.type === 'ready') setStatus('ready');
    else if (message.type === 'error') setStatus('error');
    else if (message.type === 'pick' && typeof message.lat === 'number' && typeof message.lng === 'number' && onPick) {
      const point = { lat: message.lat, lng: message.lng };
      lastSent.current = JSON.stringify({ area, marker: point });
      onPick(point);
    }
  }

  return (
    <View style={[s.root, style]} accessible accessibilityLabel={accessibilityLabel}>
      <WebView<object>
        ref={webView}
        source={{ html }}
        originWhitelist={['*']}
        onMessage={handleMessage}
        onError={() => setStatus('error')}
        // Links (e.g. the OpenStreetMap attribution) open in the browser instead of replacing the map.
        onShouldStartLoadWithRequest={request => {
          if (/^https?:/i.test(request.url)) {
            void Linking.openURL(request.url);
            return false;
          }
          return true;
        }}
        setSupportMultipleWindows={false}
        applicationNameForUserAgent="AgroTechMobile/1.0"
        nestedScrollEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        style={s.webView}
      />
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
  webView: { flex: 1, backgroundColor: 'transparent' },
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
