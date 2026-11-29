import { useAppTheme, useThemeValue } from '../../../theme/ThemeProvider';
import type { ThemeColors } from '../../../theme';
import { useCallback, useState } from 'react';
import { View, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { Text, Button, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useMarketplaceListings } from '../../../hooks/useMarketplace';
import { ListingCard } from '../../../components/marketplace/ListingCard';
import { MarketplaceListing } from '../../../types/marketplace';
import { ClinicalHeader } from '../../../components/common/ClinicalHeader';
import { SPACING, TYPOGRAPHY, RADIUS } from '../../../theme';

export default function NurseMarketplaceScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const router = useRouter();
  const [city,setCity]=useState(''),[service,setService]=useState('');
  const [offerFilter, setOfferFilter] = useState<'ALL' | 'BID' | 'NOT_BID'>('ALL');
  const { data: listings, isLoading, isError, error, refetch } = useMarketplaceListings();

  const handleRefresh = useCallback(() => {
    refetch();
  }, [refetch]);

  const handlePressListing = (id: string) => {
    router.push(`/(nurse)/marketplace/${id}` as any);
  };

  if (isLoading && !listings) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={COLORS.primaryText} size="large" />
        <Text style={styles.loadingText}>Finding available care requests...</Text>
      </View>
    );
  }

  if (isError && !listings) {
    return (
      <View style={styles.container}>
        <ClinicalHeader eyebrow="CARE MARKETPLACE" title="Available Jobs" />
        <View style={styles.centered}>
          <Text style={styles.errorText} accessibilityRole="alert">Failed to load marketplace</Text>
          <Text style={styles.errorDetail}>{(error as Error).message}</Text>
          <Button mode="contained" onPress={() => void refetch()}>Retry</Button>
          <Button onPress={() => router.push('/(nurse)/marketplace/contracts' as any)}>View contracts</Button>
        </View>
      </View>
    );
  }

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyIcon}>🩺</Text>
      <Text style={styles.emptyText}>No Active Requests</Text>
      <Text style={styles.emptySubtext}>
        There are currently no open care requests in the marketplace. Check back later!
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <ClinicalHeader
        eyebrow="CARE MARKETPLACE"
        title="Available Jobs"
        subtitle="Browse nearby patient requests &amp; submit bids"
        roundedBottom
        rightSlot={
          <Button
            mode="contained"
            compact
            buttonColor={COLORS.headerAvatarBg}
            textColor={COLORS.headerText}
            onPress={() => router.push('/(nurse)/marketplace/contracts' as any)}
          >
            Contracts
          </Button>
        }
      />

      <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, gap: SPACING.xs }}>
        <TextInput mode="outlined" outlineColor={COLORS.inputBorder} activeOutlineColor={COLORS.navy} textColor={COLORS.textDark} style={{ backgroundColor: COLORS.surfaceCard }} label="Filter by disclosed city" value={city} onChangeText={setCity} />
        <TextInput mode="outlined" outlineColor={COLORS.inputBorder} activeOutlineColor={COLORS.navy} textColor={COLORS.textDark} style={{ backgroundColor: COLORS.surfaceCard }} label="Filter service or required specialty" value={service} onChangeText={setService} />
      </View>
      <View style={styles.filterRow}>
        {([['ALL', 'All requests'], ['BID', 'My bids'], ['NOT_BID', 'Not bid yet']] as const).map(([value, label]) =>
          <Button key={value} mode={offerFilter === value ? 'contained' : 'outlined'} buttonColor={offerFilter === value ? COLORS.navy : undefined} textColor={offerFilter === value ? COLORS.headerText : COLORS.primaryText} onPress={() => setOfferFilter(value)}>{label}</Button>
        )}
      </View>
      <FlatList
        data={(listings || []).filter(item => {
          const hasBid = !!item.offers?.some(offer => offer.status === 'PENDING');
          return item.zone.toLowerCase().includes(city.trim().toLowerCase())
            && [item.careRequest.type, item.specializationRequired || ''].join(' ').toLowerCase().includes(service.trim().toLowerCase())
            && (offerFilter === 'ALL' || (offerFilter === 'BID' ? hasBid : !hasBid));
        })}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ListingCard
            listing={item}
            onPress={() => handlePressListing(item.id)}
          />
        )}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={handleRefresh}
            tintColor={COLORS.primaryText}
            colors={[COLORS.primary]}
          />
        }
      />
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) => (StyleSheet.create({
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm },
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.md,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTextWrap: {
    flex: 1,
  },
  contractsBtn: {
    borderColor: COLORS.primary,
    borderRadius: RADIUS.sm,
  },
  title: {
    ...TYPOGRAPHY.h1,
    color: COLORS.textPrimary,
  },
  subtitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  listContent: {
    padding: SPACING.md,
    flexGrow: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    padding: SPACING.xl,
  },
  loadingText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textSecondary,
    marginTop: SPACING.md,
  },
  errorText: {
    ...TYPOGRAPHY.h3,
    color: COLORS.red,
    marginBottom: SPACING.xs,
  },
  errorDetail: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
    marginTop: 60,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: SPACING.md,
  },
  emptyText: {
    ...TYPOGRAPHY.h3,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  emptySubtext: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
}));

