import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FB',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: '#172033',
  },
  description: {
    marginTop: 8,
    color: '#667085',
    fontSize: 14,
    lineHeight: 21,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  emptyList: {
    flexGrow: 1,
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#E6EAF0',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleContainer: {
    flex: 1,
  },
  groupName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#172033',
  },
  subtitle: {
    fontSize: 13,
    color: '#667085',
    marginTop: 4,
  },
  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pendingBadge: {
    backgroundColor: '#FFF3D6',
  },
  expiredBadge: {
    backgroundColor: '#FDE8E7',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  pendingText: {
    color: '#8A5A00',
  },
  expiredText: {
    color: '#B42318',
  },
  separator: {
    height: 1,
    backgroundColor: '#EDF0F4',
    marginVertical: 14,
  },
  info: {
    fontSize: 13,
    color: '#475467',
    marginBottom: 8,
    lineHeight: 19,
  },
  progressBackground: {
    height: 7,
    backgroundColor: '#E9EDF3',
    borderRadius: 10,
    overflow: 'hidden',
    marginTop: 6,
    marginBottom: 16,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#367BF5',
    borderRadius: 10,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  acceptButton: {
    flex: 1,
    backgroundColor: '#16834A',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  rejectButton: {
    flex: 1,
    backgroundColor: '#C93636',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.5,
  },
  expiredMessage: {
    color: '#B42318',
    fontSize: 13,
    lineHeight: 19,
  },
  spinner: {
    marginTop: 12,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    color: '#667085',
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#172033',
    textAlign: 'center',
  },
  emptyDescription: {
    marginTop: 8,
    fontSize: 14,
    color: '#667085',
    textAlign: 'center',
    lineHeight: 21,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#172033',
    marginBottom: 12,
  },
  modalDescription: {
    fontSize: 14,
    color: '#475467',
    lineHeight: 20,
    marginBottom: 8,
  },
  reasonInput: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    color: '#172033',
  },
  characterCount: {
    textAlign: 'right',
    color: '#667085',
    fontSize: 12,
    marginTop: 6,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    color: '#344054',
    fontSize: 14,
    fontWeight: '600',
  },
});