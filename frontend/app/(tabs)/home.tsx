import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Pedometer } from 'expo-sensors';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import { format } from 'date-fns';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function Home() {
  const { user, token, refreshUser } = useAuth();
  const [steps, setSteps] = useState(0);
  const [isPedometerAvailable, setIsPedometerAvailable] = useState('checking');
  const [lastSyncDate, setLastSyncDate] = useState<string | null>(null);

  useEffect(() => {
    checkPedometerAvailability();
    subscribeToStepCount();
  }, []);

  const checkPedometerAvailability = async () => {
    const isAvailable = await Pedometer.isAvailableAsync();
    setIsPedometerAvailable(isAvailable ? 'available' : 'unavailable');
    
    if (!isAvailable) {
      Alert.alert(
        'Pedometer Unavailable',
        'Step counting is not available on this device. Steps will be simulated for demo.'
      );
    }
  };

  const subscribeToStepCount = () => {
    const subscription = Pedometer.watchStepCount((result) => {
      setSteps(result.steps);
    });

    // Get today's steps
    const end = new Date();
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    Pedometer.getStepCountAsync(start, end).then(
      (result) => {
        setSteps(result.steps);
      },
      (error) => {
        console.log('Could not get step count:', error);
      }
    );

    return () => subscription && subscription.remove();
  };

  const syncSteps = async () => {
    if (!token) return;

    try {
      const today = format(new Date(), 'yyyy-MM-dd');
      
      const response = await axios.post(
        `${API_URL}/api/steps/update`,
        {
          steps: steps,
          date: today,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      await refreshUser();
      setLastSyncDate(new Date().toLocaleTimeString());

      if (response.data.plsc_earned > 0) {
        Alert.alert(
          'Steps Synced! 🎉',
          `You earned ${response.data.plsc_earned.toFixed(6)} PLSC coins!`
        );
      } else {
        Alert.alert('Synced', 'Steps updated successfully!');
      }
    } catch (error: any) {
      Alert.alert('Sync Failed', error.response?.data?.detail || 'Failed to sync steps');
    }
  };

  const plscEarned = steps / 100000;
  const progress = (steps % 100000) / 100000;

  return (
    <LinearGradient colors={['#0a0a0a', '#1a1a2e', '#16213e']} style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello, {user?.name}! 👋</Text>
            <Text style={styles.subtitle}>Keep moving to earn PLSC</Text>
          </View>
          <TouchableOpacity style={styles.notificationButton}>
            <Ionicons name="notifications-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* PLSC Balance Card */}
        <LinearGradient
          colors={['#4CAF50', '#45a049', '#388e3c']}
          style={styles.balanceCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Text style={styles.balanceLabel}>PLSC Balance</Text>
          <Text style={styles.balanceAmount}>{user?.plsc_balance.toFixed(4)}</Text>
          <Text style={styles.balanceSubtext}>PlusFitCoin</Text>
        </LinearGradient>

        {/* Step Counter Card */}
        <View style={styles.stepCard}>
          <View style={styles.stepHeader}>
            <Ionicons name="footsteps" size={32} color="#4CAF50" />
            <Text style={styles.stepTitle}>Today's Steps</Text>
          </View>

          <Text style={styles.stepCount}>{steps.toLocaleString()}</Text>

          <View style={styles.progressBarContainer}>
            <View style={[styles.progressBar, { width: `${progress * 100}%` }]} />
          </View>

          <Text style={styles.progressText}>
            {((100000 - (steps % 100000)).toLocaleString())} steps to earn 1 PLSC
          </Text>

          <View style={styles.earningInfo}>
            <Ionicons name="trending-up" size={20} color="#4CAF50" />
            <Text style={styles.earningText}>
              Potential: {plscEarned.toFixed(6)} PLSC
            </Text>
          </View>

          <TouchableOpacity style={styles.syncButton} onPress={syncSteps}>
            <Ionicons name="sync" size={20} color="#fff" />
            <Text style={styles.syncButtonText}>Sync Steps</Text>
          </TouchableOpacity>

          {lastSyncDate && (
            <Text style={styles.lastSync}>Last synced: {lastSyncDate}</Text>
          )}
        </View>

        {/* Quick Stats */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Ionicons name="walk" size={24} color="#4CAF50" />
            <Text style={styles.statValue}>{user?.total_steps.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Total Steps</Text>
          </View>

          <View style={styles.statCard}>
            <Ionicons name="trophy" size={24} color="#FFD700" />
            <Text style={styles.statValue}>{(user?.plsc_balance || 0).toFixed(2)}</Text>
            <Text style={styles.statLabel}>Total PLSC</Text>
          </View>
        </View>

        {/* Subscription Banner */}
        {!user?.is_subscribed && (
          <LinearGradient
            colors={['#FF6B6B', '#EE5A6F']}
            style={styles.subscriptionBanner}
          >
            <Ionicons name="star" size={32} color="#fff" />
            <View style={styles.subscriptionContent}>
              <Text style={styles.subscriptionTitle}>Premium Benefits</Text>
              <Text style={styles.subscriptionText}>Just ₹10/year!</Text>
            </View>
          </LinearGradient>
        )}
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
  scrollContent: {
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  subtitle: {
    fontSize: 14,
    color: '#aaa',
    marginTop: 4,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  balanceCard: {
    marginHorizontal: 24,
    marginBottom: 24,
    padding: 24,
    borderRadius: 20,
    elevation: 5,
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  balanceLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '600',
  },
  balanceAmount: {
    fontSize: 42,
    fontWeight: 'bold',
    color: '#fff',
    marginVertical: 8,
  },
  balanceSubtext: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  stepCard: {
    marginHorizontal: 24,
    marginBottom: 24,
    padding: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  stepTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginLeft: 12,
  },
  stepCount: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginBottom: 16,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#4CAF50',
  },
  progressText: {
    fontSize: 12,
    color: '#aaa',
    marginBottom: 16,
  },
  earningInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  earningText: {
    fontSize: 14,
    color: '#4CAF50',
    marginLeft: 8,
    fontWeight: '600',
  },
  syncButton: {
    flexDirection: 'row',
    backgroundColor: '#4CAF50',
    paddingVertical: 14,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  syncButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  lastSync: {
    fontSize: 12,
    color: '#888',
    textAlign: 'center',
    marginTop: 8,
  },
  statsContainer: {
    flexDirection: 'row',
    marginHorizontal: 24,
    marginBottom: 24,
    gap: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    borderRadius: 16,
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
  subscriptionBanner: {
    marginHorizontal: 24,
    padding: 20,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  subscriptionContent: {
    marginLeft: 16,
  },
  subscriptionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  subscriptionText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 2,
  },
});
