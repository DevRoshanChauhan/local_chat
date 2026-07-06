export interface Message {
  id: string;
  text: string; // decrypted or plaintext locally
  encryptedText?: string; // encrypted version sent over network
  timestamp: number;
  deviceName: string;
  isPinned: boolean;
  isFavorite: boolean;
  isDeleted: boolean;
  isEncrypted: boolean;
}

export interface ActiveDevice {
  name: string;
  id: string;
  lastActive: number;
  platform: string;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface SyncSettings {
  deviceName: string;
  encryptionEnabled: boolean;
  passcode: string;
  autoClipboardEnabled: boolean;
  theme: ThemeMode;
}
