import React, { useRef } from 'react';
import { 
  Settings, Shield, Clipboard, Trash2, Download, Upload, 
  Moon, Sun, Laptop, Smartphone, Monitor, Check, ChevronRight
} from 'lucide-react';
import { SyncSettings, ThemeMode } from '../types';

interface SettingsPanelProps {
  settings: SyncSettings;
  onChangeSettings: (settings: SyncSettings) => void;
  onClearHistory: () => void;
  onExportDB: () => void;
  onImportDB: (file: File) => void;
  onOpenPasscodeModal: () => void;
}

export default function SettingsPanel({
  settings,
  onChangeSettings,
  onClearHistory,
  onExportDB,
  onImportDB,
  onOpenPasscodeModal
}: SettingsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDeviceNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChangeSettings({ ...settings, deviceName: e.target.value });
  };

  const handleToggleClipboard = () => {
    onChangeSettings({ ...settings, autoClipboardEnabled: !settings.autoClipboardEnabled });
  };

  const handleThemeChange = (theme: ThemeMode) => {
    onChangeSettings({ ...settings, theme });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onImportDB(e.target.files[0]);
    }
  };

  return (
    <div className="bg-[#16161D] rounded-3xl border border-white/5 p-6 space-y-6 shadow-sm">
      <div className="flex items-center gap-2.5 pb-4 border-b border-white/5">
        <div className="p-2 bg-[#1C1C24] text-indigo-400 border border-white/5 rounded-xl">
          <Settings size={20} />
        </div>
        <div>
          <h2 className="text-base font-semibold text-white">Preferences</h2>
          <p className="text-xs text-slate-500">Configure device & sync features</p>
        </div>
      </div>

      {/* Device Name Settings */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider font-mono">Device Identity</label>
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <input
              type="text"
              value={settings.deviceName}
              onChange={handleDeviceNameChange}
              placeholder="e.g. My Phone"
              className="w-full px-4 py-3 bg-[#1C1C24] border border-white/10 rounded-2xl text-sm font-medium text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
            />
          </div>
        </div>
        <p className="text-[10px] text-slate-500">This name will represent your device in the shared drop logs.</p>
      </div>

      {/* Security settings */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider font-mono">Security</label>
        <button
          onClick={onOpenPasscodeModal}
          className="w-full flex items-center justify-between p-4 bg-[#1C1C24] border border-white/5 rounded-2xl hover:bg-white/5 transition-all text-left"
        >
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${settings.encryptionEnabled ? 'bg-amber-500/10 text-amber-400 border border-amber-500/10' : 'bg-[#16161D] text-slate-500 border border-white/5'}`}>
              <Shield size={18} />
            </div>
            <div>
              <div className="text-sm font-medium text-white flex items-center gap-2">
                AES-256 E2E Encryption
                {settings.encryptionEnabled && (
                  <span className="px-1.5 py-0.5 bg-amber-500/10 text-amber-400 font-semibold text-[9px] uppercase rounded">Active</span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {settings.encryptionEnabled ? 'Configured with secure passcode' : 'Tap to secure transfers'}
              </p>
            </div>
          </div>
          <ChevronRight size={16} className="text-slate-500" />
        </button>
      </div>

      {/* Sync Preferences */}
      <div className="space-y-3">
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider font-mono">Automations</label>
        
        <div className="flex items-center justify-between p-4 bg-[#1C1C24] border border-white/5 rounded-2xl">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${settings.autoClipboardEnabled ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/10' : 'bg-[#16161D] text-slate-500 border border-white/5'}`}>
              <Clipboard size={18} />
            </div>
            <div>
              <div className="text-sm font-medium text-white">Auto Clipboard Sync</div>
              <p className="text-xs text-slate-500">Auto broadcast copied clips in real-time</p>
            </div>
          </div>
          
          <button
            onClick={handleToggleClipboard}
            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-300 focus:outline-none ${
              settings.autoClipboardEnabled ? 'bg-indigo-600' : 'bg-white/10'
            }`}
          >
            <div
              className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-300 ${
                settings.autoClipboardEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Theme Picker */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider font-mono">Appearance</label>
        <div className="grid grid-cols-3 gap-2">
          {(['light', 'dark', 'system'] as ThemeMode[]).map((t) => {
            const isActive = settings.theme === t;
            return (
              <button
                key={t}
                onClick={() => handleThemeChange(t)}
                className={`py-2.5 px-3 flex flex-col items-center justify-center gap-1.5 rounded-2xl border text-xs font-medium transition-all ${
                  isActive 
                    ? 'border-indigo-500/50 bg-indigo-500/10 text-indigo-400 font-semibold' 
                    : 'border-white/5 bg-[#1C1C24] text-slate-400 hover:bg-white/5'
                }`}
              >
                {t === 'light' && <Sun size={15} />}
                {t === 'dark' && <Moon size={15} />}
                {t === 'system' && <Laptop size={15} />}
                <span className="capitalize text-[10px]">{t}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Database Operations */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider font-mono">Database & Logs</label>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onExportDB}
            className="flex items-center justify-center gap-2 p-3 bg-[#1C1C24] hover:bg-white/5 border border-white/5 rounded-2xl text-xs font-medium text-slate-300 transition-colors"
          >
            <Download size={14} className="text-indigo-400" /> Export DB
          </button>
          
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 p-3 bg-[#1C1C24] hover:bg-white/5 border border-white/5 rounded-2xl text-xs font-medium text-slate-300 transition-colors"
          >
            <Upload size={14} className="text-indigo-400" /> Import DB
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            accept=".json" 
            className="hidden" 
          />
        </div>

        <button
          onClick={onClearHistory}
          className="w-full flex items-center justify-center gap-2 p-3 border border-red-500/20 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-2xl text-xs font-semibold transition-colors mt-2"
        >
          <Trash2 size={14} /> Clear Sync History
        </button>
      </div>
    </div>
  );
}
