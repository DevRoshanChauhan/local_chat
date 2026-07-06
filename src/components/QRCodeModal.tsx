import React from 'react';
import { QrCode, Monitor, Smartphone, Tablet, Copy, Check, X } from 'lucide-react';

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  appUrl: string;
}

export default function QRCodeModal({ isOpen, onClose, appUrl }: QRCodeModalProps) {
  const [copied, setCopied] = React.useState(false);
  
  if (!isOpen) return null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(appUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(appUrl)}&color=24-24-27&bgcolor=255-255-255&qzone=2`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in" id="qr-modal">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800 transition-all">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 rounded-2xl">
              <QrCode size={22} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Connect Device</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Instantly pair your phone or tablet</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-col items-center text-center">
          <div className="p-4 bg-white rounded-3xl border border-zinc-150 shadow-inner mb-5 relative group overflow-hidden">
            <img 
              src={qrCodeUrl} 
              alt="Connection QR Code" 
              className="w-48 h-48 block transition-transform group-hover:scale-[1.02]"
              referrerPolicy="no-referrer"
            />
          </div>

          <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-xs mb-6">
            Scan this code with your phone or tablet camera to instantly join this private sync session.
          </p>

          <div className="w-full space-y-3.5 bg-zinc-50 dark:bg-zinc-950/40 p-4 rounded-2xl border border-zinc-100 dark:border-zinc-900/50">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400 dark:text-zinc-500 font-medium">PAIRING LINK</span>
              <button 
                onClick={handleCopyLink}
                className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
              >
                {copied ? (
                  <>
                    <Check size={12} /> Copied!
                  </>
                ) : (
                  <>
                    <Copy size={12} /> Copy Link
                  </>
                )}
              </button>
            </div>
            <div className="font-mono text-xs text-zinc-600 dark:text-zinc-300 select-all truncate bg-white dark:bg-zinc-950 p-2.5 rounded-xl border border-zinc-150 dark:border-zinc-800">
              {appUrl}
            </div>
          </div>

          <div className="flex gap-5 justify-center mt-6 w-full text-zinc-400 dark:text-zinc-500 text-[10px] font-medium tracking-wider uppercase border-t border-zinc-100 dark:border-zinc-800/80 pt-5">
            <span className="flex items-center gap-1.5"><Smartphone size={12} /> Android</span>
            <span className="flex items-center gap-1.5"><Tablet size={12} /> Tablet</span>
            <span className="flex items-center gap-1.5"><Monitor size={12} /> Ubuntu / PC</span>
          </div>
        </div>
      </div>
    </div>
  );
}
