import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import { format, parseISO } from 'date-fns';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Transaction {
  id: string;
  type: string;
  amount: number;
  description: string;
  timestamp: string;
  balance_after: number;
}

interface LeaderboardUser {
  name: string;
  total_steps: number;
  plsc_balance: number;
  rank: number;
}

export default function Rewards() {
  const { user, token, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'transfer' | 'leaderboard' | 'transactions'>('transfer');
  const [transferEmail, setTransferEmail] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
  const [leaderboardType, setLeaderboardType] = useState<'steps' | 'coins'>('steps');

  useEffect(() => {
    if (activeTab === 'transactions') {
      fetchTransactions();
    } else if (activeTab === 'leaderboard') {
      fetchLeaderboard();
    }
  }, [activeTab, leaderboardType]);

  const fetchTransactions = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/api/transactions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setTransactions(response.data);
    } catch (error) {
      console.error('Failed to fetch transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      const endpoint = leaderboardType === 'steps' ? '/api/leaderboard/steps' : '/api/leaderboard/coins';
      const response = await axios.get(`${API_URL}${endpoint}`);
      setLeaderboard(response.data);
    } catch (error) {
      console.error('Failed to fetch leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTransfer = async () => {
    if (!transferEmail || !transferAmount) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    const amount = parseFloat(transferAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    if (amount > (user?.plsc_balance || 0)) {
      Alert.alert('Error', 'Insufficient balance');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(
        `${API_URL}/api/transactions/transfer`,
        {
          to_email: transferEmail,
          amount: amount,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      Alert.alert('Success! 🎉', response.data.message);
      setTransferEmail('');
      setTransferAmount('');
      await refreshUser();
    } catch (error: any) {
      Alert.alert('Transfer Failed', error.response?.data?.detail || 'Failed to transfer coins');
    } finally {
      setLoading(false);
    }
  };

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case 'earned':
        return 'trending-up';
      case 'bonus':
        return 'gift';
      case 'transfer_in':
        return 'arrow-down';
      case 'transfer_out':
        return 'arrow-up';
      default:
        return 'swap-horizontal';
    }
  };

  const getTransactionColor = (type: string) => {
    switch (type) {
      case 'earned':
      case 'bonus':
      case 'transfer_in':
        return '#4CAF50';
      case 'transfer_out':
        return '#FF6B6B';
      default:
        return '#888';
    }
  };

  return (
    <LinearGradient colors={['#0a0a0a', '#1a1a2e', '#16213e']} style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Rewards</Text>
          <Text style={styles.subtitle}>Manage your PLSC coins</Text>
        </View>

        {/* Balance Card */}
        <LinearGradient
          colors={['#4CAF50', '#45a049', '#388e3c']}
          style={styles.balanceCard}
        >
          <Text style={styles.balanceLabel}>Available Balance</Text>
          <Text style={styles.balanceAmount}>{user?.plsc_balance.toFixed(4)} PLSC</Text>
        </LinearGradient>

        {/* Tabs */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'transfer' && styles.tabActive]}
            onPress={() => setActiveTab('transfer')}
          >
            <Text style={[styles.tabText, activeTab === 'transfer' && styles.tabTextActive]}>
              Transfer
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'leaderboard' && styles.tabActive]}
            onPress={() => setActiveTab('leaderboard')}
          >
            <Text style={[styles.tabText, activeTab === 'leaderboard' && styles.tabTextActive]}>
              Leaderboard
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'transactions' && styles.tabActive]}
            onPress={() => setActiveTab('transactions')}
          >
            <Text style={[styles.tabText, activeTab === 'transactions' && styles.tabTextActive]}>
              History
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tab Content */}
        <View style={styles.content}>
          {activeTab === 'transfer' && (
            <View>
              <Text style={styles.sectionTitle}>Send PLSC to Another User</Text>

              <View style={styles.inputContainer}>
                <Ionicons name="mail-outline" size={20} color="#888" style={styles.icon} />
                <TextInput
                  style={styles.input}
                  placeholder="Recipient's Email"
                  placeholderTextColor="#888"
                  value={transferEmail}
                  onChangeText={setTransferEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.inputContainer}>
                <Ionicons name="logo-bitcoin" size={20} color="#FFD700" style={styles.icon} />
                <TextInput
                  style={styles.input}
                  placeholder="Amount"
                  placeholderTextColor="#888"
                  value={transferAmount}
                  onChangeText={setTransferAmount}
                  keyboardType="decimal-pad"
                />
              </View>

              <TouchableOpacity
                style={[styles.transferButton, loading && styles.buttonDisabled]}
                onPress={handleTransfer}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="send" size={20} color="#fff" />
                    <Text style={styles.transferButtonText}>Send PLSC</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          {activeTab === 'leaderboard' && (
            <View>
              <View style={styles.leaderboardToggle}>
                <TouchableOpacity
                  style={[styles.toggleButton, leaderboardType === 'steps' && styles.toggleButtonActive]}
                  onPress={() => setLeaderboardType('steps')}
                >
                  <Text style={[styles.toggleText, leaderboardType === 'steps' && styles.toggleTextActive]}>
                    Steps
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.toggleButton, leaderboardType === 'coins' && styles.toggleButtonActive]}
                  onPress={() => setLeaderboardType('coins')}
                >
                  <Text style={[styles.toggleText, leaderboardType === 'coins' && styles.toggleTextActive]}>
                    Coins
                  </Text>
                </TouchableOpacity>
              </View>

              {loading ? (
                <ActivityIndicator size="large" color="#4CAF50" style={styles.loader} />
              ) : (
                leaderboard.map((item, index) => (
                  <View key={index} style={styles.leaderboardCard}>
                    <View style={styles.rankBadge}>
                      {item.rank <= 3 ? (
                        <Ionicons
                          name="trophy"
                          size={24}
                          color={item.rank === 1 ? '#FFD700' : item.rank === 2 ? '#C0C0C0' : '#CD7F32'}
                        />
                      ) : (
                        <Text style={styles.rankText}>#{item.rank}</Text>
                      )}
                    </View>

                    <View style={styles.leaderboardInfo}>
                      <Text style={styles.leaderboardName}>{item.name}</Text>
                      <Text style={styles.leaderboardStats}>
                        {leaderboardType === 'steps'
                          ? `${item.total_steps.toLocaleString()} steps`
                          : `${item.plsc_balance.toFixed(4)} PLSC`}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          {activeTab === 'transactions' && (
            <View>
              {loading ? (
                <ActivityIndicator size="large" color="#4CAF50" style={styles.loader} />
              ) : transactions.length === 0 ? (
                <View style={styles.emptyState}>
                  <Ionicons name="receipt-outline" size={64} color="#444" />
                  <Text style={styles.emptyText}>No transactions yet</Text>
                </View>
              ) : (
                transactions.map((transaction) => (
                  <View key={transaction.id} style={styles.transactionCard}>
                    <View
                      style={[
                        styles.transactionIcon,
                        { backgroundColor: `${getTransactionColor(transaction.type)}20` },
                      ]}
                    >
                      <Ionicons
                        name={getTransactionIcon(transaction.type) as any}
                        size={20}
                        color={getTransactionColor(transaction.type)}
                      />
                    </View>

                    <View style={styles.transactionInfo}>
                      <Text style={styles.transactionDescription}>{transaction.description}</Text>
                      <Text style={styles.transactionDate}>
                        {format(parseISO(transaction.timestamp), 'MMM d, yyyy h:mm a')}
                      </Text>
                    </View>

                    <View style={styles.transactionAmount}>
                      <Text
                        style={[
                          styles.transactionValue,
                          { color: getTransactionColor(transaction.type) },
                        ]}
                      >
                        {transaction.amount > 0 ? '+' : ''}{transaction.amount.toFixed(6)}
                      </Text>
                      <Text style={styles.transactionBalance}>
                        Bal: {transaction.balance_after.toFixed(4)}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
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
  balanceCard: {
    marginHorizontal: 24,
    marginBottom: 24,
    padding: 24,
    borderRadius: 20,
    elevation: 5,
  },
  balanceLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '600',
  },
  balanceAmount: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 8,
  },
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: 24,
    marginBottom: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10,
  },
  tabActive: {
    backgroundColor: '#4CAF50',
  },
  tabText: {
    fontSize: 14,
    color: '#888',
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#fff',
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    marginBottom: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  icon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    paddingVertical: 16,
    color: '#fff',
    fontSize: 16,
  },
  transferButton: {
    flexDirection: 'row',
    backgroundColor: '#4CAF50',
    paddingVertical: 16,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  transferButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  leaderboardToggle: {
    flexDirection: 'row',
    marginBottom: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 4,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  toggleButtonActive: {
    backgroundColor: '#4CAF50',
  },
  toggleText: {
    fontSize: 14,
    color: '#888',
    fontWeight: '600',
  },
  toggleTextActive: {
    color: '#fff',
  },
  loader: {
    marginTop: 40,
  },
  leaderboardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  rankBadge: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  rankText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#888',
  },
  leaderboardInfo: {
    flex: 1,
  },
  leaderboardName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  leaderboardStats: {
    fontSize: 14,
    color: '#4CAF50',
    marginTop: 2,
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
  transactionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  transactionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionDescription: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  transactionDate: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  transactionAmount: {
    alignItems: 'flex-end',
  },
  transactionValue: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  transactionBalance: {
    fontSize: 11,
    color: '#888',
    marginTop: 2,
  },
});
