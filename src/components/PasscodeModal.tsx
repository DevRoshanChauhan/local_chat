import React, { useState } from 'react';
import { Shield, Key, Eye, EyeOff, Check, X } from 'lucide-react';

interface PasscodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPasscode: string;
  onSave: (passcode: string) => void;
}

export default function PasscodeModal({ isOpen, onClose, currentPasscode, onSave }: PasscodeModalProps) {
  const [passcode, setPasscode] = useState(currentPasscode);
  const [showPass, setShowPass] = useState(false);
  const [saved, setSaved] = useState(false);

  const getFingerprint = (str: string): string => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(16).toUpperCase();
  };

  if (!isOpen) return null;

  const handleSave = () => {
    onSave(passcode);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" id="passcode-modal">
      <div className="w-full max-w-md bg-[#16161D] rounded-3xl p-6 shadow-2xl border border-white/5 transition-all">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 text-amber-400 border border-amber-500/10 rounded-2xl">
              <Shield size={22} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">End-to-End Encryption</h3>
              <p className="text-xs text-slate-500">Secure transfers with AES-256</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 hover:bg-white/5 rounded-full text-slate-400 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4">
          <p className="text-sm text-slate-300 leading-relaxed">
            Every device must use the <strong>exact same passcode</strong> to successfully decrypt messages. Plaintext never leaves your browser.
          </p>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-400 flex items-center gap-1.5 font-mono">
              <Key size={13} className="text-indigo-400" /> Encryption Passcode
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter a secure shared key"
                className="w-full px-4 py-3 bg-[#1C1C24] border border-white/10 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 text-white placeholder-slate-600 transition-all pr-10 animate-pulse-none"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {passcode && (
            <div className="p-3 bg-[#1C1C24] rounded-xl border border-white/5 flex items-center justify-between">
              <span className="text-xs text-slate-500">Key Fingerprint</span>
              <span className="font-mono text-xs text-amber-400 bg-amber-500/10 border border-amber-500/10 px-2 py-0.5 rounded">
                {/* Simple client hash representation */}
                {getFingerprint(passcode)}
              </span>
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              onClick={() => {
                setPasscode('');
                onSave('');
                onClose();
              }}
              className="flex-1 py-3 text-sm font-medium text-slate-400 hover:bg-white/5 rounded-2xl border border-white/5 transition-colors"
            >
              Disable E2EE
            </button>
            <button
              onClick={handleSave}
              disabled={saved}
              className={`flex-1 py-3 text-sm font-semibold rounded-2xl flex items-center justify-center gap-1.5 transition-all shadow-sm ${
                saved 
                  ? 'bg-emerald-600 text-white' 
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white'
              }`}
            >
              {saved ? (
                <>
                  <Check size={16} /> Saved!
                </>
              ) : (
                'Enable Encryption'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
