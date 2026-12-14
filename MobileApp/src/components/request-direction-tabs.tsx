import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/app-text';

type RequestDirectionTabsProps = {
  active: 'sent' | 'received';
};

const TABS = [
  { key: 'sent', label: 'Envoyées', route: '/operations/initiated' },
  { key: 'received', label: 'Reçues', route: '/pendingoperation' },
] as const;

export default function RequestDirectionTabs({
  active,
}: RequestDirectionTabsProps) {
  return (
    <View style={styles.container}>
      {TABS.map((tab) => {
        const selected = tab.key === active;

        return (
          <Pressable
            key={tab.key}
            style={[styles.tab, selected && styles.tabActive]}
            onPress={() => {
              if (!selected) router.replace(tab.route);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.label, selected && styles.labelActive]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 14,
    padding: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ece9df',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: 12,
  },
  tabActive: {
    backgroundColor: '#f6f5f0',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  labelActive: {
    fontWeight: '800',
    color: '#111827',
  },
});
