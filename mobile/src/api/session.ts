import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { User } from '../types';

export let API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL
  ?? (Platform.OS === 'web' ? '' : 'http://192.168.1.163:8782');

const TOKEN_KEY = 'subly_auth_token';
const USER_KEY = 'subly_auth_user';
const SERVER_KEY = 'subly_server_url';

let currentToken: string | null = null;
let currentUser: User | null = null;

export async function loadServer(): Promise<void> {
  if (Platform.OS !== 'web') {
    API_BASE_URL = await AsyncStorage.getItem(SERVER_KEY) || API_BASE_URL;
  }
}

export async function setServer(value: string): Promise<void> {
  const url = new URL(value.trim());
  const localHTTP = /^192\.168\.\d{1,3}\.\d{1,3}$|^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$|^172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(url.hostname);
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && localHTTP))
      || !url.hostname || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Укажи HTTPS-адрес сервера или его локальный IP с портом.');
  }
  if (url.origin === API_BASE_URL) return;
  await clearAuthSession();
  await AsyncStorage.setItem(SERVER_KEY, url.origin);
  API_BASE_URL = url.origin;
}

export async function setAuthSession(token: string, user: User): Promise<void> {
  currentToken = token;
  currentUser = user;
  await AsyncStorage.setItem(TOKEN_KEY, token);
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function clearAuthSession(): Promise<void> {
  currentToken = null;
  currentUser = null;
  await AsyncStorage.removeItem(TOKEN_KEY);
  await AsyncStorage.removeItem(USER_KEY);
}

export async function getAuthSession(): Promise<{ token: string | null; user: User | null }> {
  if (!currentToken) {
    currentToken = await AsyncStorage.getItem(TOKEN_KEY);
  }
  if (!currentUser) {
    const userStr = await AsyncStorage.getItem(USER_KEY);
    if (userStr) {
      try {
        currentUser = JSON.parse(userStr);
      } catch {}
    }
  }
  return { token: currentToken, user: currentUser };
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const { token } = await getAuthSession();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}
