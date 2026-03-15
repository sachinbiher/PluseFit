import React, { useState } from 'react';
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
import { useAuth } from '../../contexts/AuthContext';
import { useRouter } from 'expo-router';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function Profile() {
  const { user, token, logout } = useAuth();
  const router = useRouter();
  const [subscribing, setSubscribing] = useState(false);

  const handleSubscribe = async () => {
    if (!token) return;

    Alert.alert(
      'Subscribe to Premium',
      'Subscription: ₹10 per year\n\nNote: Payment is mocked for demo. In production, Razorpay integration will be added.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Subscribe',
          onPress: async () => {
            setSubscribing(true);
            try {
              await axios.post(
                `${API_URL}/api/subscription/subscribe`,
                {},
                {
                  headers: { Authorization: `Bearer ${token}` },
                }
              );
              Alert.alert('Success! 🎉', 'You are now a premium member!');
              // Refresh user data
              window.location.reload();
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.detail || 'Subscription failed');
            } finally {
              setSubscribing(false);
            }
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  return (
    <LinearGradient colors={['#0a0a0a', '#1a1a2e', '#16213e']} style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.header}>
          <LinearGradient
            colors={['#4CAF50', '#388e3c']}
            style={styles.avatarContainer}
          >
            <Text style={styles.avatarText}>{user?.name.charAt(0).toUpperCase()}</Text>
          </LinearGradient>

          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.email}>{user?.email}</Text>

          {user?.is_subscribed && (
            <View style={styles.premiumBadge}>
              <Ionicons name="star" size={16} color="#FFD700" />
              <Text style={styles.premiumText}>Premium Member</Text>
            </View>
          )}
        </View>

        {/* Stats Cards */}
        <View style={styles.statsSection}>
          <View style={styles.statCard}>
            <Ionicons name="logo-bitcoin" size={32} color="#FFD700" />
            <Text style={styles.statValue}>{user?.plsc_balance.toFixed(4)}</Text>
            <Text style={styles.statLabel}>PLSC Balance</Text>
          </View>

          <View style={styles.statCard}>
            <Ionicons name="footsteps" size={32} color="#4CAF50" />
            <Text style={styles.statValue}>{user?.total_steps.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Total Steps</Text>
          </View>
        </View>

        {/* Menu Options */}
        <View style={styles.menuSection}>
          {!user?.is_subscribed && (
            <TouchableOpacity
              style={styles.menuItem}
              onPress={handleSubscribe}
              disabled={subscribing}
            >
              <View style={styles.menuLeft}>
                <View style={[styles.menuIconContainer, { backgroundColor: 'rgba(255, 107, 107, 0.2)' }]}>
                  <Ionicons name="star" size={24} color="#FF6B6B" />
                </View>
                <View style={styles.menuText}>
                  <Text style={styles.menuTitle}>Subscribe to Premium</Text>
                  <Text style={styles.menuSubtitle}>Just ₹10 per year</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#888" />
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconContainer, { backgroundColor: 'rgba(76, 175, 80, 0.2)' }]}>
                <Ionicons name="notifications" size={24} color="#4CAF50" />
              </View>
              <View style={styles.menuText}>
                <Text style={styles.menuTitle}>Notifications</Text>
                <Text style={styles.menuSubtext}>Manage your notifications</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#888" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconContainer, { backgroundColor: 'rgba(33, 150, 243, 0.2)' }]}>
                <Ionicons name="shield-checkmark" size={24} color="#2196F3" />
              </View>
              <View style={styles.menuText}>
                <Text style={styles.menuTitle}>Privacy & Security</Text>
                <Text style={styles.menuSubtext}>Manage your data</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#888" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconContainer, { backgroundColor: 'rgba(156, 39, 176, 0.2)' }]}>
                <Ionicons name="help-circle" size={24} color="#9C27B0" />
              </View>
              <View style={styles.menuText}>
                <Text style={styles.menuTitle}>Help & Support</Text>
                <Text style={styles.menuSubtext}>Get help and FAQs</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#888" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconContainer, { backgroundColor: 'rgba(255, 152, 0, 0.2)' }]}>
                <Ionicons name="information-circle" size={24} color="#FF9800" />
              </View>
              <View style={styles.menuText}>
                <Text style={styles.menuTitle}>About PlusFit</Text>
                <Text style={styles.menuSubtext}>Version 1.0.0</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#888" />
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out" size={20} color="#FF6B6B" />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>Made with ❤️ for Health & Fitness</Text>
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
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 24,
  },
  avatarContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarText: {
    fontSize: 40,
    fontWeight: 'bold',
    color: '#fff',
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  email: {
    fontSize: 14,
    color: '#aaa',
  },
  premiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.4)',
  },
  premiumText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFD700',
    marginLeft: 6,
  },
  statsSection: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    marginBottom: 24,
    gap: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 20,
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
  menuSection: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuText: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  menuSubtitle: {
    fontSize: 12,
    color: '#4CAF50',
    marginTop: 2,
  },
  menuSubtext: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 24,
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 107, 107, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.3)',
  },
  logoutText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FF6B6B',
    marginLeft: 8,
  },
  footer: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 24,
    marginBottom: 24,
  },
});
