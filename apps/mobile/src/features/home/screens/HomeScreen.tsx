import { useQuery } from '@apollo/client/react';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/navigation/Icon';
import { ActionTile, AppText, Button, Card, EmptyState, ErrorState, Hero, LinkButton, LoadingState, Screen, SectionHeader } from '@/components/ui';
import { useSession } from '@/features/auth/session';
import { ThreadCard } from '@/features/community/components/ThreadCard';
import { THREADS } from '@/features/community/operations';
import { ListingSummary } from '@/features/market/components/ListingSummary';
import { PriceCard } from '@/features/market/components/PriceCard';
import { INCOMING_ORDERS, LISTINGS, MARKET } from '@/features/market/operations';
import { supportedScanCrops } from '@/features/plant-diagnosis/metadata';
import { LanguagePicker } from '@/i18n/LanguagePicker';
import { useLanguage } from '@/i18n/LanguageProvider';
import { createStyles, useTheme } from '@/theme';

const PREVIEW_COUNT = 3;

function greeting(hour: number, translate: ReturnType<typeof useLanguage>['t']) {
  if (hour < 12) return translate('Good morning');
  if (hour < 17) return translate('Good afternoon');
  return translate('Good evening');
}

/** Dashboard: quick actions, the offline scanner, and previews of market and community activity. */
export function HomeScreen() {
  const s = useStyles();
  const t = useTheme();
  const { t: translate } = useLanguage();
  const { user } = useSession();
  const prices = useQuery(MARKET);
  const listings = useQuery(LISTINGS);
  const threads = useQuery(THREADS);
  const isFarmer = !!user?.roles.includes('FARMER');
  // Shares the cached result with the Incoming orders screen; skipped for buyer-only accounts.
  const incoming = useQuery(INCOMING_ORDERS, { skip: !isFarmer, fetchPolicy: 'cache-and-network' });
  const newOrders = incoming.data?.incomingOrders.filter(order => order.status === 'PLACED').length ?? 0;
  const name = user ? user.name || user.username : '';

  return (
    <Screen>
      <Hero
        eyebrow={greeting(new Date().getHours(), translate) + (name ? ', ' + name : '')}
        title={translate('What would you like to do today?')}
        body={translate('Check a sick plant, look up a crop, follow market prices, or ask other farmers.')}
      />

      {newOrders > 0 && (
        <Card style={s.ordersCard}>
          <View style={s.scanHeader}>
            <View style={s.scanIcon}>
              <Icon name="incoming" size={24} color={t.colors.onPrimary} />
            </View>
            <View style={s.scanText}>
              <AppText variant="subtitle">{translate('New orders')}</AppText>
              <AppText variant="muted">
                {newOrders === 1
                  ? translate('1 new order is waiting for your response.')
                  : translate('{count} new orders are waiting for your response.', { count: newOrders })}
              </AppText>
            </View>
          </View>
          <Button label={translate('Review orders')} icon="arrowRight" onPress={() => router.push('/incoming')} style={s.scanButton} />
        </Card>
      )}

      <LanguagePicker />

      <View style={s.grid}>
        <View style={s.gridRow}>
          <ActionTile label={translate('Scan a leaf')} icon="scan" onPress={() => router.push('/scan')} />
          <ActionTile label={translate('Crop Library')} icon="library" onPress={() => router.push('/crops')} />
        </View>
        <View style={s.gridRow}>
          <ActionTile label={translate('Market')} icon="market" onPress={() => router.push('/market')} />
          <ActionTile label={translate('Community')} icon="community" onPress={() => router.push('/community')} />
        </View>
      </View>

      <Card style={s.scanCard}>
        <View style={s.scanHeader}>
          <View style={s.scanIcon}>
            <Icon name="scan" size={24} color={t.colors.onPrimary} />
          </View>
          <View style={s.scanText}>
            <AppText variant="subtitle">{translate('Crop health scan')}</AppText>
            <AppText variant="muted">{translate('Runs on your phone. No internet needed and your photo stays on the device.')}</AppText>
          </View>
        </View>
        <AppText variant="caption" style={s.supported}>{translate('Supported crops:')} {supportedScanCrops().join(', ')}</AppText>
        <Button label={translate('Scan a leaf')} icon="arrowRight" onPress={() => router.push('/scan')} style={s.scanButton} />
      </Card>

      <PreviewSection
        title={translate('Market prices')}
        href="/market"
        loading={prices.loading}
        error={!!prices.error}
        onRetry={() => void prices.refetch()}
        empty={!prices.data?.marketPrices.length}
        emptyText={translate('No authorized market observations are available yet.')}>
        {prices.data?.marketPrices.slice(0, PREVIEW_COUNT).map(price => <PriceCard key={price.id} price={price} />)}
      </PreviewSection>

      <PreviewSection
        title={translate('Fresh harvest')}
        href="/market"
        loading={listings.loading}
        error={!!listings.error}
        onRetry={() => void listings.refetch()}
        empty={!listings.data?.listings.length}
        emptyText={translate('No harvest listings yet.')}>
        {listings.data?.listings.slice(0, PREVIEW_COUNT).map(listing => (
          <ListingSummary key={listing.id} listing={listing} onPress={() => router.push({ pathname: '/listing/[id]', params: { id: listing.id } })} />
        ))}
      </PreviewSection>

      <PreviewSection
        title={translate('Community')}
        href="/community"
        loading={threads.loading}
        error={!!threads.error}
        onRetry={() => void threads.refetch()}
        empty={!threads.data?.threads.length}
        emptyText={translate('No discussions yet. Start the first question.')}>
        {threads.data?.threads.slice(0, PREVIEW_COUNT).map(thread => (
          <ThreadCard key={thread.id} thread={thread} onPress={() => router.push({ pathname: '/thread/[id]', params: { id: thread.id } })} />
        ))}
      </PreviewSection>
    </Screen>
  );
}

type PreviewSectionProps = {
  title: string;
  href: Href;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  empty: boolean;
  emptyText: string;
  children: ReactNode;
};

/** A titled preview with a "See all" link and compact loading, error and empty states. */
function PreviewSection({ title, href, loading, error, onRetry, empty, emptyText, children }: PreviewSectionProps) {
  const { t } = useLanguage();
  return (
    <>
      <SectionHeader
        title={title}
        action={<LinkButton label={t('See all')} accessibilityLabel={t('See all') + ' ' + title.toLowerCase()} onPress={() => router.push(href)} />}
      />
      {loading && <LoadingState />}
      {error && <ErrorState text={t('{title} could not be loaded.', { title })} onRetry={onRetry} />}
      {!loading && !error && empty && <EmptyState text={emptyText} />}
      {children}
    </>
  );
}

const useStyles = createStyles(t => ({
  grid: { gap: t.spacing.sm + 2, marginTop: t.spacing.lg },
  gridRow: { flexDirection: 'row', gap: t.spacing.sm + 2 },
  scanCard: { marginTop: t.spacing.xxl },
  ordersCard: { marginTop: t.spacing.lg, borderColor: t.colors.primary, borderWidth: 2 },
  scanHeader: { flexDirection: 'row', gap: t.spacing.md, alignItems: 'flex-start' },
  scanIcon: {
    width: 44,
    height: 44,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanText: { flex: 1, gap: 2 },
  supported: { marginTop: t.spacing.md },
  scanButton: { marginTop: t.spacing.md },
}));
