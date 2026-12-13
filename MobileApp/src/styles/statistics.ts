
import { StyleSheet } from 'react-native';

const LIME = '#F6C300';
const DARK = '#111827';
const MUTED = '#6b7280';
const BG = '#f6f5f0';

export const styles = StyleSheet.create({

    pieContainer: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 6,
  },
  pieCenterValue: {
    fontSize: 24,
    fontWeight: '800',
    color: DARK,
  },
  pieCenterLabel: {
    fontSize: 10,
    color: MUTED,
    marginTop: 2,
  },
  pieLegend: {
    marginTop: 16,
    gap: 10,
  },
  pieLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pieLegendLabel: {
    flex: 1,
    fontSize: 13,
    color: DARK,
    fontWeight: '600',
  },
  pieLegendValue: {
    fontSize: 13,
    color: MUTED,
    fontWeight: '700',
  },
  container: {
    flex: 1,
    backgroundColor: BG,
  },

  header: {
    paddingTop: 54,
    paddingHorizontal: 20,
    paddingBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: DARK,
  },
  headerSubtitle: {
    fontSize: 12,
    color: MUTED,
    marginTop: 3,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: LIME,
    alignItems: 'center',
    justifyContent: 'center',
  },

  content: {
    paddingHorizontal: 20,
    paddingBottom: 35,
  },
  groupHeader: {
    marginTop: 8,
    marginBottom: 20,
  },
  groupLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: MUTED,
    letterSpacing: 1.2,
  },
  groupName: {
    fontSize: 20,
    fontWeight: '800',
    color: DARK,
    marginTop: 5,
  },

  cardsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    minHeight: 142,
  },
  cardIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#eaf5d6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },
  failedIcon: {
    backgroundColor: '#fee2e2',
  },
  statValue: {
    fontSize: 27,
    fontWeight: '800',
    color: DARK,
  },
  statLabel: {
    fontSize: 12,
    color: MUTED,
    marginTop: 4,
    lineHeight: 17,
  },

  successCard: {
    backgroundColor: '#000000',
    borderRadius: 20,
    padding: 19,
    marginBottom: 16,
  },
  successTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  successLabel: {
    color: '#d1d5db',
    fontSize: 13,
  },
  successValue: {
    color: '#ffffff',
    fontSize: 31,
    fontWeight: '800',
    marginTop: 5,
  },
  successIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: LIME,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBackground: {
    height: 8,
    borderRadius: 10,
    backgroundColor: '#374151',
    overflow: 'hidden',
    marginTop: 18,
  },
  progressValue: {
    height: '100%',
    backgroundColor: LIME,
    borderRadius: 10,
  },
  successDescription: {
    fontSize: 11,
    color: '#d1d5db',
    marginTop: 10,
  },

  chartCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 17,
    marginBottom: 15,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: DARK,
  },
  chartSubtitle: {
    fontSize: 11,
    color: MUTED,
    marginTop: 5,
  },
  chartIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#eef5df',
    alignItems: 'center',
    justifyContent: 'center',
  },

  periodSelector: {
    flexDirection: 'row',
    backgroundColor: BG,
    borderRadius: 13,
    padding: 4,
    marginTop: 20,
  },
  periodButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
  },
  periodButtonActive: {
    backgroundColor: LIME,
  },
  periodText: {
    fontSize: 12,
    fontWeight: '600',
    color: MUTED,
  },
  periodTextActive: {
    color: DARK,
    fontWeight: '800',
  },

  totalAmountContainer: {
    marginTop: 20,
    marginBottom: 12,
  },
  totalAmountLabel: {
    color: MUTED,
    fontSize: 11,
  },
  totalAmountValue: {
    color: DARK,
    fontSize: 23,
    fontWeight: '800',
    marginTop: 5,
  },
  axisLabel: {
    color: MUTED,
    fontSize: 9,
  },
  emptyChart: {
    height: 190,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyChartText: {
    fontSize: 12,
    color: MUTED,
    textAlign: 'center',
  },
  chartLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 10,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: LIME,
  },
  legendText: {
    fontSize: 10,
    color: MUTED,
  },

  totalTransactionsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  totalTransactionsIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: '#eef5df',
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalTransactionsLabel: {
    fontSize: 11,
    color: MUTED,
  },
  totalTransactionsValue: {
    fontSize: 21,
    fontWeight: '800',
    color: DARK,
    marginTop: 4,
  },
  footerText: {
    fontSize: 10,
    color: MUTED,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 18,
  },

  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
  },
  loadingText: {
    color: MUTED,
    fontSize: 13,
    marginTop: 12,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: DARK,
    marginTop: 14,
  },
  errorText: {
    fontSize: 13,
    color: MUTED,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
  },
  retryButton: {
    backgroundColor: LIME,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginTop: 20,
  },
  retryButtonText: {
    fontSize: 13,
    fontWeight: '800',
    color: DARK,
  },
});