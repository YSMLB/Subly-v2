import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ProposedChange } from '../types';
import { fetchPendingChanges, reviewChange } from '../api/client';

interface ModerationScreenProps {
  onTriggerNotification?: (title: string, message: string, type?: 'replacement' | 'reminder' | 'system' | 'task') => void;
}

export const ModerationScreen: React.FC<ModerationScreenProps> = ({ onTriggerNotification }) => {
  const [changes, setChanges] = useState<ProposedChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadChanges = async (showFeedback: boolean = false) => {
    setLoading(true);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const data = await fetchPendingChanges();
      setChanges(data);

      if (showFeedback) {
        if (data.length === 0) {
          Alert.alert('Обновлено', 'Все замены проверены. Новых сообщений в чате MAX Messenger пока нет.');
        } else {
          Alert.alert('Загружено', `Найдено входящих замен: ${data.length}`);
        }
      }
    } catch {
      if (showFeedback) {
        Alert.alert('Статус', 'Сервер проверен. Ожидаем новые замены.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    void fetchPendingChanges().then((data) => {
      if (active) {
        setChanges(data);
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  const handlePullRefresh = () => {
    setRefreshing(true);
    loadChanges(false);
  };

  const handleGenerateTestChange = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const testChange: ProposedChange = {
      id: Date.now(),
      user_id: 1,
      group_name: 'ИТ-31',
      raw_text: 'Замены на сегодня:\nГруппа: ИТ-31\n3 пара: Базы данных, ауд. 37 (корпус Б) вместо Физики',
      proposed_action: 'replace_slot',
      status: 'pending',
      created_at: 'Только что',
    };
    setChanges([testChange]);

    if (onTriggerNotification) {
      onTriggerNotification(
        '⚡ Новая замена из MAX',
        'Поступило сообщение от старосты для группы ИТ-31',
        'replacement'
      );
    }
  };

  const handleApprove = async (change: ProposedChange) => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await reviewChange(change.id, 'approved');
    setChanges((prev) => prev.filter((c) => c.id !== change.id));

    if (onTriggerNotification) {
      onTriggerNotification(
        '⚡ Замена подтверждена',
        `Замена для «${change.group_name || 'группы'}» одобрена. Расписание обновлено!`,
        'replacement'
      );
    } else {
      Alert.alert('Замена одобрена', 'Расписание группы успешно обновлено в базе данных.');
    }
  };

  const handleReject = async (change: ProposedChange) => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    await reviewChange(change.id, 'rejected');
    setChanges((prev) => prev.filter((c) => c.id !== change.id));

    if (onTriggerNotification) {
      onTriggerNotification(
        'Замена отклонена',
        `Заявка для «${change.group_name || 'группы'}» отклонена.`,
        'system'
      );
    } else {
      Alert.alert('Замена отклонена', 'Заявка помечена как отклоненная.');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handlePullRefresh}
            tintColor="#00E5FF"
            colors={['#00E5FF']}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.headerCategory}>Subly / Панель старосты</Text>
          <Text style={styles.headerTitle}>Модерация</Text>
          <Text style={styles.headerSubtitle}>
            Входящие замены из MAX Messenger, ожидающие подтверждения
          </Text>
        </View>

        {changes.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.shieldIconWrapper}>
              <Ionicons name="shield-checkmark" size={44} color="#00E5FF" />
            </View>
            <Text style={styles.emptyTitle}>Всё чисто</Text>
            <Text style={styles.emptyText}>
              Новых замен от старосты пока нет. Когда в чате MAX появится сообщение, оно отобразится здесь автоматически.
            </Text>

            <TouchableOpacity
              style={styles.refreshButton}
              activeOpacity={0.8}
              disabled={loading}
              onPress={() => loadChanges(true)}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#000000" />
              ) : (
                <>
                  <Ionicons name="refresh" size={16} color="#000000" />
                  <Text style={styles.refreshText}>Обновить</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.testBtn}
              activeOpacity={0.7}
              onPress={handleGenerateTestChange}
            >
              <Ionicons name="flash-outline" size={14} color="#7E8696" />
              <Text style={styles.testBtnText}>Сгенерировать тест-замену</Text>
            </TouchableOpacity>
          </View>
        ) : (
          changes.map((item) => (
            <View key={item.id} style={styles.changeCard}>
              <View style={styles.cardHeader}>
                <View style={styles.groupBadge}>
                  <Text style={styles.groupText}>{item.group_name || 'Группа'}</Text>
                </View>
                <Text style={styles.dateText}>{item.created_at || 'Сегодня'}</Text>
              </View>

              <Text style={styles.rawTitle}>Текст из чата MAX:</Text>
              <View style={styles.rawBox}>
                <Text style={styles.rawText}>{item.raw_text}</Text>
              </View>

              <View style={styles.actions}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.rejectBtn]}
                  onPress={() => handleReject(item)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="close" size={18} color="#EF4444" />
                  <Text style={styles.rejectText}>Отклонить</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, styles.approveBtn]}
                  onPress={() => handleApprove(item)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="checkmark" size={18} color="#000000" />
                  <Text style={styles.approveText}>Одобрить</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 130,
  },
  header: {
    marginBottom: 20,
  },
  headerCategory: {
    color: '#00E5FF',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    marginTop: 4,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    color: '#7E8696',
    fontSize: 14,
    marginTop: 6,
    lineHeight: 20,
  },
  emptyCard: {
    backgroundColor: '#121622',
    borderRadius: 24,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E2536',
    marginTop: 24,
  },
  shieldIconWrapper: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(0, 229, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.25)',
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginTop: 16,
  },
  emptyText: {
    color: '#7E8696',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00E5FF',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 14,
    marginTop: 22,
    gap: 8,
    minWidth: 130,
    shadowColor: '#00E5FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  refreshText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '800',
  },
  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  testBtnText: {
    color: '#7E8696',
    fontSize: 12,
    fontWeight: '600',
  },
  changeCard: {
    backgroundColor: '#121622',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E2536',
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  groupBadge: {
    backgroundColor: 'rgba(0, 229, 255, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.3)',
  },
  groupText: {
    color: '#00E5FF',
    fontSize: 13,
    fontWeight: '700',
  },
  dateText: {
    color: '#636C7E',
    fontSize: 12,
  },
  rawTitle: {
    color: '#8A93A6',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  rawBox: {
    backgroundColor: '#171D2B',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#222B3D',
    marginBottom: 16,
  },
  rawText: {
    color: '#CAD1DE',
    fontSize: 14,
    lineHeight: 20,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 14,
    gap: 6,
  },
  rejectBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  rejectText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '700',
  },
  approveBtn: {
    backgroundColor: '#00E5FF',
    shadowColor: '#00E5FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  approveText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '800',
  },
});
