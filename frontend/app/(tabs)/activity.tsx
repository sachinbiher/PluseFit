import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import { format, parseISO } from 'date-fns';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface StepHistory {
  date: string;
  steps: number;
  plsc_earned: number;
}

export default function Activity() {
  const { token } = useAuth();
  const [history, setHistory] = useState<StepHistory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    if (!token) return;

    try {
      const response = await axios.get(`${API_URL}/api/steps/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setHistory(response.data);
    } catch (error) {
      console.error('Failed to fetch history:', error);
    } finally {
      setLoading(false);
    }
  };

  const totalSteps = history.reduce((sum, day) => sum + day.steps, 0);
  const totalPLSC = history.reduce((sum, day) => sum + day.plsc_earned, 0);
  const avgSteps = history.length > 0 ? Math.round(totalSteps / history.length) : 0;

  return (
    <LinearGradient colors={['#0a0a0a', '#1a1a2e', '#16213e']} style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Activity History</Text>
          <Text style={styles.subtitle}>Track your progress</Text>
        </View>

        {/* Stats Summary */}
        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Ionicons name="footsteps" size={24} color="#4CAF50" />
            <Text style={styles.statValue}>{totalSteps.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Total Steps</Text>
          </View>

          <View style={styles.statBox}>
            <Ionicons name="analytics" size={24} color="#2196F3" />
            <Text style={styles.statValue}>{avgSteps.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Avg/Day</Text>
          </View>

          <View style={styles.statBox}>
            <Ionicons name="logo-bitcoin" size={24} color="#FFD700" />
            <Text style={styles.statValue}>{totalPLSC.toFixed(4)}</Text>
            <Text style={styles.statLabel}>PLSC Earned</Text>
          </View>

          <View style={styles.statBox}>
            <Ionicons name="calendar" size={24} color="#9C27B0" />
            <Text style={styles.statValue}>{history.length}</Text>
            <Text style={styles.statLabel}>Active Days</Text>
          </View>
        </View>

        {/* History List */}
        <View style={styles.historySection}>
          <Text style={styles.sectionTitle}>Daily History</Text>

          {loading ? (
            <ActivityIndicator size="large" color="#4CAF50" style={styles.loader} />
          ) : history.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="footsteps-outline" size={64} color="#444" />
              <Text style={styles.emptyText}>No activity yet</Text>
              <Text style={styles.emptySubtext}>Start walking to see your history!</Text>
            </View>
          ) : (
            history.map((day, index) => (
              <View key={index} style={styles.historyCard}>
                <View style={styles.historyLeft}>
                  <View style={styles.dateCircle}>
                    <Text style={styles.dateDay}>
                      {format(parseISO(day.date), 'd')}
                    </Text>
                    <Text style={styles.dateMonth}>
                      {format(parseISO(day.date), 'MMM')}
                    </Text>
                  </View>
                </View>

                <View style={styles.historyCenter}>
                  <Text style={styles.historySteps}>{day.steps.toLocaleString()}</Text>
                  <Text style={styles.historyLabel}>steps</Text>
                </View>

                <View style={styles.historyRight}>
                  <View style={styles.plscBadge}>
                    <Ionicons name="logo-bitcoin" size={16} color="#FFD700" />
                    <Text style={styles.plscAmount}>+{day.plsc_earned.toFixed(6)}</Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 24,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  subtitle: {
    fontSize: 14,
    color: '#aaa',
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  statBox: {
    width: '47%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    borderRadius: 16,
    margin: '1.5%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#aaa',
    marginTop: 4,
  },
  historySection: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
  },
  loader: {
    marginTop: 40,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#666',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#555',
    marginTop: 8,
  },
  historyCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
  },
  historyLeft: {
    marginRight: 16,
  },
  dateCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  dateDay: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  dateMonth: {
    fontSize: 10,
    color: '#4CAF50',
    marginTop: 2,
  },
  historyCenter: {
    flex: 1,
  },
  historySteps: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  historyLabel: {
    fontSize: 12,
    color: '#aaa',
    marginTop: 2,
  },
  historyRight: {
    alignItems: 'flex-end',
  },
  plscBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)',
  },
  plscAmount: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFD700',
    marginLeft: 4,
  },
});
