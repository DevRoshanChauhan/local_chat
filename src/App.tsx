import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Laptop, Smartphone, Tablet, Shield, Key, QrCode, Clipboard, 
  Trash2, Search, Settings, MessageSquareCode, Globe, Wifi, WifiOff,
  Star, Pin, Plus, HelpCircle, Check, Info, FileText, Moon, Sun, Monitor
} from 'lucide-react';
import { Message, ActiveDevice, SyncSettings, ThemeMode } from './types';
import { encryptText, decryptText } from './utils/crypto';
import SettingsPanel from './components/SettingsPanel';
import MessageList from './components/MessageList';
import MessageInput from './components/MessageInput';
import PasscodeModal from './components/PasscodeModal';
import QRCodeModal from './components/QRCodeModal';

// Generate a unique client/device ID that persists in local storage
function getOrCreateDeviceId() {
  let id = localStorage.getItem('personal_drop_device_id');
  if (!id) {
    id = 'dev_' + Math.random().toString(36).substring(2, 11);
    localStorage.setItem('personal_drop_device_id', id);
  }
  return id;
}

const DEFAULT_SETTINGS: SyncSettings = {
  deviceName: 'Web client',
  encryptionEnabled: false,
  passcode: '',
  autoClipboardEnabled: false,
  theme: 'system'
};

export default function App() {
  // Device details
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  
  // Settings state
  const [settings, setSettings] = useState<SyncSettings>(() => {
    try {
      const saved = localStorage.getItem('personal_drop_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Default device name based on user-agent if not configured
        if (!parsed.deviceName || parsed.deviceName === 'Web client') {
          const ua = navigator.userAgent;
          if (/android/i.test(ua)) parsed.deviceName = 'Android Phone';
          else if (/ipad|tablet/i.test(ua)) parsed.deviceName = 'Android Tablet';
          else if (/linux/i.test(ua)) parsed.deviceName = 'Ubuntu Laptop';
          else parsed.deviceName = 'PC / Browser';
        }
        return parsed;
      }
    } catch (_) {}
    
    // Auto detect platform on first load
    const ua = navigator.userAgent;
    let initialName = 'Laptop Browser';
    if (/android/i.test(ua)) initialName = 'Android Phone';
    else if (/ipad|tablet/i.test(ua)) initialName = 'Android Tablet';
    else if (/linux/i.test(ua)) initialName = 'Ubuntu Laptop';
    
    return { ...DEFAULT_SETTINGS, deviceName: initialName };
  });

  // Save settings
  useEffect(() => {
    localStorage.setItem('personal_drop_settings', JSON.stringify(settings));
    
    // Update theme class
    const root = window.document.documentElement;
    if (settings.theme === 'dark' || (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings]);

  // Handle system theme changes dynamically
  useEffect(() => {
    if (settings.theme !== 'system') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      const root = window.document.documentElement;
      if (e.matches) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [settings.theme]);

  // Core Messages database
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem('personal_drop_messages');
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return [];
  });

  // Save messages to local storage
  useEffect(() => {
    localStorage.setItem('personal_drop_messages', JSON.stringify(messages));
  }, [messages]);

  // WebSocket sync states
  const [connected, setConnected] = useState(false);
  const [activeDevices, setActiveDevices] = useState<ActiveDevice[]>([]);
  const socketRef = useRef<WebSocket | null>(null);

  // Modals state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPasscodeModalOpen, setIsPasscodeModalOpen] = useState(false);
  const [isQRCodeModalOpen, setIsQRCodeModalOpen] = useState(false);

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'pinned' | 'favorites'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Simulated Remote Devices for preview purposes
  const [showSimulators, setShowSimulators] = useState(false);

  // Clipboard synchronization ref for monitoring
  const [lastLocalClipboard, setLastLocalClipboard] = useState('');

  // Setup WebSocket connection
  useEffect(() => {
    let active = true;
    let reconnectTimeout: NodeJS.Timeout;

    function connect() {
      if (!active) return;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      console.log('Connecting to sync hub:', wsUrl);

      const socket = new WebSocket(wsUrl);
      socketRef.current = socket;

      socket.onopen = () => {
        if (!active) return;
        setConnected(true);
        console.log('Connected to sync hub successfully');

        // Immediately send registration heartbeat
        sendHeartbeat(socket);
      };

      socket.onmessage = async (event) => {
        if (!active) return;
        try {
          const data = JSON.parse(event.data);
          const { type, payload } = data;

          switch (type) {
            case 'init': {
              const serverMsgs: Message[] = payload.messages;
              const serverDevices: ActiveDevice[] = payload.devices;

              setActiveDevices(serverDevices.filter(d => d.id !== deviceId));

              // Reconcile messages: merge server messages into client state
              setMessages(prev => {
                const merged = [...prev];
                serverMsgs.forEach(srv => {
                  const existingIdx = merged.findIndex(m => m.id === srv.id);
                  if (existingIdx === -1) {
                    merged.push(srv);
                  } else {
                    merged[existingIdx] = { ...merged[existingIdx], ...srv };
                  }
                });
                return merged;
              });
              break;
            }

            case 'devices:update': {
              const list: ActiveDevice[] = payload;
              setActiveDevices(list.filter(d => d.id !== deviceId));
              break;
            }

            case 'message:receive': {
              const msg: Message = payload;
              // If encrypted, decrypt immediately
              let processedText = msg.text;
              if (msg.isEncrypted && msg.encryptedText && settings.encryptionEnabled) {
                processedText = await decryptText(msg.encryptedText, settings.passcode);
              }
              
              setMessages(prev => {
                if (prev.some(m => m.id === msg.id)) return prev;
                return [{ ...msg, text: processedText }, ...prev];
              });
              break;
            }

            case 'message:updated': {
              const updatedMsg: Partial<Message> & { id: string } = payload;
              setMessages(prev => prev.map(m => {
                if (m.id === updatedMsg.id) {
                  return { ...m, ...updatedMsg };
                }
                return m;
              }));
              break;
            }

            case 'message:deleted': {
              const deletedId: string = payload;
              setMessages(prev => prev.map(m => {
                if (m.id === deletedId) {
                  return { ...m, isDeleted: true };
                }
                return m;
              }));
              break;
            }

            case 'history:cleared': {
              setMessages([]);
              break;
            }

            case 'clipboard:received': {
              const clipPayload = payload;
              // If clipboard sync is enabled, try writing it to browser clipboard or show sync indicator
              if (settings.autoClipboardEnabled) {
                let textToCopy = clipPayload.text;
                if (clipPayload.isEncrypted && settings.encryptionEnabled) {
                  textToCopy = await decryptText(clipPayload.encryptedText, settings.passcode);
                }
                
                // Show a quick sync notice and write to clipboard
                if (navigator.clipboard && navigator.clipboard.writeText) {
                  try {
                    await navigator.clipboard.writeText(textToCopy);
                    // Add a system drop message indicating clipboard sync took place!
                    addLocalNotification(`Clipboard synced from ${clipPayload.deviceName}`);
                  } catch (_) {
                    console.warn('Unable to auto-write clipboard, permissions needed');
                  }
                }
              }
              break;
            }
          }
        } catch (err) {
          console.error('Error processing sync packet:', err);
        }
      };

      socket.onclose = () => {
        if (!active) return;
        setConnected(false);
        setActiveDevices([]);
        console.warn('Sync hub disconnected, retrying in 3s...');
        reconnectTimeout = setTimeout(connect, 3000);
      };

      socket.onerror = (err) => {
        console.error('WS Connection error:', err);
        socket.close();
      };
    }

    connect();

    return () => {
      active = false;
      clearTimeout(reconnectTimeout);
      if (socketRef.current) socketRef.current.close();
    };
  }, [deviceId, settings.encryptionEnabled, settings.passcode, settings.autoClipboardEnabled]);

  // Periodic heartbeat loop (every 8 seconds)
  useEffect(() => {
    const handle = setInterval(() => {
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        sendHeartbeat(socketRef.current);
      }
    }, 8000);
    return () => clearInterval(handle);
  }, [settings.deviceName]);

  const sendHeartbeat = (socket: WebSocket) => {
    socket.send(JSON.stringify({
      type: 'heartbeat',
      payload: {
        id: deviceId,
        name: settings.deviceName,
        platform: 'Web / Responsive'
      }
    }));
  };

  // Helper to append a local notification to help user
  const addLocalNotification = (text: string) => {
    const notification: Message = {
      id: 'notify_' + Date.now(),
      text,
      timestamp: Date.now(),
      deviceName: 'System',
      isPinned: false,
      isFavorite: false,
      isDeleted: false,
      isEncrypted: false
    };
    setMessages(prev => [notification, ...prev]);
  };

  // Send a message over sync channel
  const handleSendMessage = async (text: string) => {
    const timestamp = Date.now();
    const id = 'msg_' + Math.random().toString(36).substring(2, 11) + '_' + timestamp;
    
    let isEncrypted = false;
    let encryptedText = '';
    
    if (settings.encryptionEnabled && settings.passcode) {
      isEncrypted = true;
      encryptedText = await encryptText(text, settings.passcode);
    }

    const messagePayload: Message = {
      id,
      text, // local has decoded plaintext for instant rendering
      encryptedText: isEncrypted ? encryptedText : undefined,
      timestamp,
      deviceName: settings.deviceName,
      isPinned: false,
      isFavorite: false,
      isDeleted: false,
      isEncrypted
    };

    // Add to local state immediately (Optimistic Update)
    setMessages(prev => [messagePayload, ...prev]);

    // Send to server over WS
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'message:send',
        payload: {
          ...messagePayload,
          // Clear raw text if encrypted before wire transmission!
          text: isEncrypted ? encryptedText : text 
        }
      }));

      // If auto clipboard sync is on, also broadcast a clipboard event!
      if (settings.autoClipboardEnabled) {
        socketRef.current.send(JSON.stringify({
          type: 'clipboard:sync',
          payload: {
            deviceName: settings.deviceName,
            text: isEncrypted ? encryptedText : text,
            encryptedText: isEncrypted ? encryptedText : undefined,
            isEncrypted
          }
        }));
      }
    }
  };

  // Delete message
  const handleDeleteMessage = (id: string) => {
    setMessages(prev => prev.map(m => m.id === id ? { ...m, isDeleted: true } : m));
    
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'message:delete',
        payload: id
      }));
    }
  };

  // Toggle Pinned
  const handleTogglePin = (id: string) => {
    let pinVal = false;
    setMessages(prev => prev.map(m => {
      if (m.id === id) {
        pinVal = !m.isPinned;
        return { ...m, isPinned: pinVal };
      }
      return m;
    }));

    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'message:update',
        payload: { id, isPinned: pinVal }
      }));
    }
  };

  // Toggle Favorite
  const handleToggleFavorite = (id: string) => {
    let favVal = false;
    setMessages(prev => prev.map(m => {
      if (m.id === id) {
        favVal = !m.isFavorite;
        return { ...m, isFavorite: favVal };
      }
      return m;
    }));

    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'message:update',
        payload: { id, isFavorite: favVal }
      }));
    }
  };

  // Copy message text to clipboard
  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    const msg = messages.find(m => m.text === text);
    if (msg) {
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1500);
    }
  };

  // Clear sync history
  const handleClearHistory = () => {
    if (window.confirm('Are you sure you want to completely erase the sync history across all connected devices?')) {
      setMessages([]);
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({
          type: 'history:clear'
        }));
      }
    }
  };

  // Export DB
  const handleExportDB = () => {
    const dataStr = JSON.stringify(messages, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `personal_drop_history_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Import DB
  const handleImportDB = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target?.result as string);
        if (Array.isArray(imported)) {
          setMessages(prev => {
            const merged = [...prev];
            imported.forEach(msg => {
              if (msg.id && !merged.some(m => m.id === msg.id)) {
                merged.push(msg);
              }
            });
            return merged;
          });
          alert('Database imported successfully!');
        } else {
          alert('Invalid database format. Expected JSON array of messages.');
        }
      } catch (err) {
        alert('Failed to read database file: ' + err);
      }
    };
    reader.readAsText(file);
  };

  // Enable/Save passcode passcode settings
  const handleSavePasscode = (passcode: string) => {
    setSettings(prev => ({
      ...prev,
      encryptionEnabled: !!passcode,
      passcode
    }));
  };

  // Sandbox simulation actions to mimic other connected platforms
  const simulateRemoteAction = async (deviceType: 'phone' | 'tablet' | 'linux', customText?: string) => {
    const rand = Math.random().toString(36).substring(7);
    const details = {
      phone: { name: 'Samsung Galaxy Tab A9', platform: 'Android' },
      tablet: { name: 'Android Phone Simulator', platform: 'Android' },
      linux: { name: 'Ubuntu Core VM', platform: 'Linux' }
    }[deviceType];

    const simId = `sim_device_${deviceType}`;
    
    // 1. Send simulated heartbeat to server
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'heartbeat',
        payload: {
          id: simId,
          name: details.name,
          platform: details.platform
        }
      }));

      // 2. Generate simulated message
      const text = customText || {
        phone: 'Dropped an OTP token: 827-104 (Exp. 5 mins)',
        tablet: 'Here is the SQL schema update query:\nALTER TABLE users ADD COLUMN api_token VARCHAR(255);',
        linux: 'sudo systemctl restart nginx.service'
      }[deviceType];

      const timestamp = Date.now();
      const msgId = `sim_msg_${rand}_${timestamp}`;

      let isEncrypted = false;
      let encryptedText = '';
      if (settings.encryptionEnabled && settings.passcode) {
        isEncrypted = true;
        encryptedText = await encryptText(text, settings.passcode);
      }

      // Send to real WebSocket server acting as this remote client!
      socketRef.current.send(JSON.stringify({
        type: 'message:send',
        payload: {
          id: msgId,
          text: isEncrypted ? encryptedText : text,
          encryptedText: isEncrypted ? encryptedText : undefined,
          timestamp,
          deviceName: details.name,
          isPinned: false,
          isFavorite: false,
          isDeleted: false,
          isEncrypted
        }
      }));
    }
  };

  return (
    <div className="min-h-screen bg-[#0F0F12] font-sans text-slate-200 transition-colors flex flex-col">
      {/* Dynamic Header */}
      <header className="sticky top-0 z-40 bg-[#0F0F12]/90 backdrop-blur-md border-b border-white/5 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <MessageSquareCode size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white italic">Personal Drop</h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-red-500'}`} />
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                {connected ? 'Sync Hub Active' : 'Local Only Mode'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Quick Stats & Toggles */}
          {settings.encryptionEnabled && (
            <div 
              onClick={() => setIsPasscodeModalOpen(true)}
              className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 bg-amber-500/10 text-amber-400 rounded-xl text-xs font-semibold cursor-pointer hover:bg-amber-500/20 transition-all border border-amber-500/20"
            >
              <Shield size={13} />
              <span>E2EE Active</span>
            </div>
          )}

          {settings.autoClipboardEnabled && (
            <div className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 bg-indigo-500/10 text-indigo-400 rounded-xl text-xs font-semibold border border-indigo-500/10">
              <Clipboard size={13} />
              <span>Clip Sync On</span>
            </div>
          )}

          <button
            onClick={() => setIsQRCodeModalOpen(true)}
            title="Connect another device"
            className="p-2 hover:bg-white/5 text-slate-400 rounded-xl transition-all border border-white/5"
          >
            <QrCode size={18} />
          </button>

          <button
            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            title="Toggle Preferences"
            className={`p-2 rounded-xl transition-all border ${
              isSettingsOpen 
                ? 'bg-white/10 border-white/10 text-white' 
                : 'hover:bg-white/5 border-white/5 text-slate-400'
            }`}
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      {/* Main Grid Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Side Menu (Connected Devices, Simulated Sandboxes, Quick Help) */}
        <section className="lg:col-span-4 space-y-6">
          
          {/* Active Device Card */}
          <div className="bg-[#16161D] rounded-3xl border border-white/5 p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">My Device Profile</h3>
            <div className="flex items-center gap-3 bg-[#1C1C24] p-3 rounded-2xl border border-white/5">
              <div className="p-2.5 bg-indigo-600/20 text-indigo-400 rounded-xl">
                <Laptop size={18} />
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Active Name</span>
                <p className="text-sm font-semibold text-white">{settings.deviceName}</p>
              </div>
            </div>

            {/* Other Devices List */}
            <div className="space-y-2.5">
              <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <span>Other Connected Devices</span>
                <span className="bg-[#1C1C24] text-indigo-400 border border-white/5 px-1.5 py-0.5 rounded font-bold">{activeDevices.length}</span>
              </h4>
              
              {activeDevices.length === 0 ? (
                <p className="text-xs text-slate-500 italic p-3 bg-black/10 rounded-xl border border-white/5">
                  No other active devices in this session yet. Share your QR code to connect another!
                </p>
              ) : (
                <div className="space-y-1.5">
                  {activeDevices.map(d => (
                    <div key={d.id} className="flex items-center justify-between p-3 bg-[#1C1C24] rounded-xl border border-white/5">
                      <div className="flex items-center gap-2.5">
                        <div className="p-1.5 bg-indigo-500/10 text-indigo-400 rounded-lg">
                          {d.platform.toLowerCase().includes('android') ? <Smartphone size={14} /> : <Monitor size={14} />}
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-200">{d.name}</p>
                          <span className="text-[9px] text-slate-500 font-mono">ID: {d.id}</span>
                        </div>
                      </div>
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)] shrink-0" title="Active" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Device Simulators - Great for evaluating cross-device workflows! */}
          <div className="bg-[#16161D] rounded-3xl border border-white/5 p-5 shadow-sm space-y-3">
            <button 
              onClick={() => setShowSimulators(!showSimulators)}
              className="w-full flex items-center justify-between text-left"
            >
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Globe size={13} className="text-indigo-400" /> Interactive Simulator Sandbox
              </h3>
              <span className="text-[10px] font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/10 px-2 py-0.5 rounded">
                {showSimulators ? 'Hide' : 'Show'}
              </span>
            </button>
            
            {showSimulators && (
              <div className="space-y-3 pt-2 border-t border-white/5 animate-fade-in">
                <p className="text-xs text-slate-400 leading-relaxed">
                  Want to see the real-time sync in action right now? Click these buttons to mimic transfers being dropped from simulated devices!
                </p>
                <div className="space-y-2">
                  <button
                    onClick={() => simulateRemoteAction('phone')}
                    className="w-full flex items-center gap-2 px-3 py-2 bg-[#1C1C24] hover:bg-white/5 border border-white/5 rounded-xl text-xs font-medium text-slate-300 transition-colors"
                  >
                    <Smartphone size={13} className="text-indigo-400" />
                    <span>Drop OTP from Android Tablet</span>
                  </button>

                  <button
                    onClick={() => simulateRemoteAction('tablet')}
                    className="w-full flex items-center gap-2 px-3 py-2 bg-[#1C1C24] hover:bg-white/5 border border-white/5 rounded-xl text-xs font-medium text-slate-300 transition-colors"
                  >
                    <Smartphone size={13} className="text-emerald-400" />
                    <span>Drop SQL query from Android Phone</span>
                  </button>

                  <button
                    onClick={() => simulateRemoteAction('linux')}
                    className="w-full flex items-center gap-2 px-3 py-2 bg-[#1C1C24] hover:bg-white/5 border border-white/5 rounded-xl text-xs font-medium text-slate-300 transition-colors"
                  >
                    <Laptop size={13} className="text-amber-400" />
                    <span>Drop shell command from Ubuntu Laptop</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick instructions guide */}
          <div className="bg-indigo-950/10 rounded-3xl border border-indigo-500/10 p-5 space-y-3">
            <h4 className="text-xs font-bold text-indigo-400 flex items-center gap-1.5 uppercase tracking-wide font-sans">
              <Info size={14} /> Quick Guide
            </h4>
            <ul className="text-xs text-slate-400 space-y-2 leading-relaxed font-medium list-disc pl-4">
              <li>Open this site on your mobile phone or laptop.</li>
              <li>Any text or link dropped immediately synchronizes across all tabs!</li>
              <li>If you configure <strong>E2EE Passcode</strong>, raw content is encrypted in-browser, rendering as encrypted data if other devices lack the matching passcode.</li>
            </ul>
          </div>
        </section>

        {/* Right Side Column (Messages list & input & configuration menu) */}
        <section className="lg:col-span-8 space-y-6">
          
          {/* Main Controls Panel (Filters + Search) */}
          <div className="bg-[#16161D] rounded-3xl border border-white/5 p-4 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
            
            {/* Tab Filters */}
            <div className="flex bg-[#1C1C24] p-1.5 rounded-2xl w-full md:w-auto border border-white/5">
              {(['all', 'pinned', 'favorites'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFilterMode(tab)}
                  className={`flex-1 md:flex-initial px-4 py-2 text-xs font-semibold capitalize rounded-xl transition-all ${
                    filterMode === tab
                      ? 'bg-[#16161D] text-white shadow-sm font-bold border border-white/5'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-1 justify-center">
                    {tab === 'pinned' && <Pin size={11} className="text-indigo-400" />}
                    {tab === 'favorites' && <Star size={11} className="text-amber-400" />}
                    {tab}
                  </span>
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-64">
              <input
                type="text"
                placeholder="Search history..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-[#1C1C24] border border-white/10 rounded-2xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/50 text-white placeholder-slate-600 transition-all"
              />
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={13} />
            </div>
          </div>

          {/* Conditional Preference Screen */}
          {isSettingsOpen && (
            <div className="animate-fade-in">
              <SettingsPanel
                settings={settings}
                onChangeSettings={setSettings}
                onClearHistory={handleClearHistory}
                onExportDB={handleExportDB}
                onImportDB={handleImportDB}
                onOpenPasscodeModal={() => setIsPasscodeModalOpen(true)}
              />
            </div>
          )}

          {/* Main Drop Area */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">Shared Drops History</h3>
            
            <div className="space-y-4">
              {/* Message Typing Box */}
              <MessageInput onSendMessage={handleSendMessage} />

              {/* Message Feed list */}
              <div className="bg-[#16161D] rounded-3xl border border-white/5 p-4 min-h-[400px]">
                <MessageList
                  messages={messages}
                  searchQuery={searchQuery}
                  filterMode={filterMode}
                  onDelete={handleDeleteMessage}
                  onTogglePin={handleTogglePin}
                  onToggleFavorite={handleToggleFavorite}
                  onCopy={handleCopyText}
                  copiedId={copiedId}
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Shared Modals */}
      <PasscodeModal
        isOpen={isPasscodeModalOpen}
        onClose={() => setIsPasscodeModalOpen(false)}
        currentPasscode={settings.passcode}
        onSave={handleSavePasscode}
      />

      <QRCodeModal
        isOpen={isQRCodeModalOpen}
        onClose={() => setIsQRCodeModalOpen(false)}
        appUrl={window.location.href}
      />
    </div>
  );
}
