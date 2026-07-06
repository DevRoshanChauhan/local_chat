import React, { useMemo } from 'react';
import { 
  Copy, Trash2, Pin, Star, Check, Shield, ShieldAlert, ShieldCheck, 
  ExternalLink, Calendar, Search, Laptop, Smartphone, Tablet, Globe
} from 'lucide-react';
import { Message } from '../types';

interface MessageListProps {
  messages: Message[];
  searchQuery: string;
  filterMode: 'all' | 'pinned' | 'favorites';
  onDelete: (id: string) => void;
  onTogglePin: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onCopy: (text: string) => void;
  copiedId: string | null;
}

// Helper to format time
function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Helper to format full date
function formatDate(timestamp: number): string {
  const d = new Date(timestamp);
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

// Helper to render platform icon
function getDeviceIcon(deviceName: string) {
  const lower = deviceName.toLowerCase();
  if (lower.includes('ubuntu') || lower.includes('linux') || lower.includes('laptop') || lower.includes('desktop') || lower.includes('pc') || lower.includes('windows')) {
    return <Laptop size={13} className="text-indigo-400" />;
  }
  if (lower.includes('tablet') || lower.includes('ipad') || lower.includes('tab')) {
    return <Tablet size={13} className="text-indigo-400" />;
  }
  if (lower.includes('phone') || lower.includes('android') || lower.includes('iphone') || lower.includes('mobile')) {
    return <Smartphone size={13} className="text-indigo-400" />;
  }
  return <Globe size={13} className="text-indigo-400" />;
}

// Simple link detector and linkifier
function LinkifiedText({ text }: { text: string }) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);

  if (parts.length === 1) return <span className="whitespace-pre-wrap break-all">{text}</span>;

  return (
    <span className="whitespace-pre-wrap break-all">
      {parts.map((part, i) => {
        if (part.match(urlRegex)) {
          return (
            <a 
              key={i} 
              href={part} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-indigo-600 dark:text-indigo-400 font-medium underline inline-flex items-center gap-1 hover:text-indigo-800 dark:hover:text-indigo-300 break-all"
            >
              {part} <ExternalLink size={11} className="shrink-0" />
            </a>
          );
        }
        return part;
      })}
    </span>
  );
}

export default function MessageList({
  messages,
  searchQuery,
  filterMode,
  onDelete,
  onTogglePin,
  onToggleFavorite,
  onCopy,
  copiedId
}: MessageListProps) {
  
  // Filter messages based on search query and tab selection
  const filteredMessages = useMemo(() => {
    let result = messages.filter(m => !m.isDeleted);

    if (filterMode === 'pinned') {
      result = result.filter(m => m.isPinned);
    } else if (filterMode === 'favorites') {
      result = result.filter(m => m.isFavorite);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(m => 
        m.text.toLowerCase().includes(q) || 
        m.deviceName.toLowerCase().includes(q)
      );
    }

    // Sort: Pinned first, then by timestamp descending
    return result.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return b.timestamp - a.timestamp; // Newest first
    });
  }, [messages, searchQuery, filterMode]);

  // Group messages by date
  const groupedMessages = useMemo(() => {
    const groups: { [key: string]: Message[] } = {};
    filteredMessages.forEach(m => {
      const dateStr = formatDate(m.timestamp);
      if (!groups[dateStr]) {
        groups[dateStr] = [];
      }
      groups[dateStr].push(m);
    });
    return groups;
  }, [filteredMessages]);

  if (filteredMessages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
        <div className="p-4 bg-[#1C1C24] border border-white/5 rounded-full mb-4">
          <Search size={28} className="text-slate-500" />
        </div>
        <h3 className="text-sm font-semibold text-white">No drops found</h3>
        <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
          {searchQuery ? 'Try adjusting your search query or filters.' : 'Type or copy some text and press SEND to drop it here.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {(Object.entries(groupedMessages) as [string, Message[]][]).map(([date, msgs]) => (
        <div key={date} className="space-y-3">
          {/* Date Header */}
          <div className="flex items-center justify-center gap-2 py-1">
            <span className="h-px bg-white/5 flex-1"></span>
            <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 tracking-wider uppercase bg-[#1C1C24] px-2.5 py-1 rounded-full border border-white/5">
              <Calendar size={10} className="text-indigo-400" /> {date}
            </span>
            <span className="h-px bg-white/5 flex-1"></span>
          </div>

          <div className="space-y-3">
            {msgs.map((msg) => {
              const isCopied = copiedId === msg.id;
              const isEncryptedPlaceholder = msg.text.startsWith('[Encrypted:');
              
              // Detect command/code blocks for special terminal styling
              const isCommandOrCode = (() => {
                const trimmed = msg.text.trim();
                const commandWords = ['sudo', 'apt', 'docker', 'npm', 'yarn', 'pnpm', 'git', 'pip', 'python', 'node', 'adb', 'curl', 'wget', 'ssh', 'cat', 'ls', 'mvn', 'gradle', 'mkdir', 'cd', 'rm'];
                const firstWord = trimmed.split(/[\s\n]+/)[0];
                const hasCodeKeywords = /[{};=()<>]/g.test(trimmed) || trimmed.includes('\n') && (trimmed.toLowerCase().includes('select ') || trimmed.toLowerCase().includes('alter table'));
                return commandWords.includes(firstWord) || hasCodeKeywords;
              })();

              return (
                <div 
                  key={msg.id}
                  className={`group relative p-5 bg-[#1C1C24] border rounded-2xl transition-all hover:shadow-lg ${
                    msg.isPinned 
                      ? 'border-indigo-500/20 bg-[#1C1C24] shadow-md shadow-indigo-500/5' 
                      : 'border-white/5 bg-[#1C1C24]'
                  }`}
                  id={`msg-${msg.id}`}
                >
                  {/* Top line metadata */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 px-2.5 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/5 rounded text-[10px] font-bold uppercase tracking-wide">
                        {getDeviceIcon(msg.deviceName)}
                        <span>{msg.deviceName}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 uppercase tracking-tighter">
                        {formatTime(msg.timestamp)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 text-[10px]">
                      {msg.isEncrypted && (
                        <div 
                          title={isEncryptedPlaceholder ? 'Encrypted with a different passcode' : 'E2E Encrypted Transfer'}
                          className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-md ${
                            isEncryptedPlaceholder 
                              ? 'bg-red-500/10 text-red-400 font-semibold' 
                              : 'bg-emerald-500/10 text-emerald-400 font-semibold'
                          }`}
                        >
                          {isEncryptedPlaceholder ? <ShieldAlert size={10} /> : <ShieldCheck size={10} />}
                          <span>E2EE</span>
                        </div>
                      )}
                      {msg.isPinned && (
                        <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/10 px-1.5 py-0.5 rounded-md font-semibold flex items-center gap-0.5">
                          <Pin size={9} /> PINNED
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Main text content */}
                  <div className="text-slate-300 text-sm leading-relaxed pr-2 font-sans select-text">
                    {isEncryptedPlaceholder ? (
                      <span className="text-slate-500 italic font-mono flex items-center gap-1.5">
                        <ShieldAlert size={14} className="text-red-400 shrink-0" /> {msg.text}
                      </span>
                    ) : isCommandOrCode ? (
                      <div className="bg-black/30 rounded-xl p-3.5 font-mono text-xs text-indigo-200 border border-indigo-500/10 whitespace-pre-wrap break-all select-text">
                        {msg.text}
                      </div>
                    ) : (
                      <LinkifiedText text={msg.text} />
                    )}
                  </div>

                  {/* Actions Bar */}
                  <div className="flex items-center justify-end gap-1.5 mt-4 pt-3 border-t border-white/5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-150">
                    <button
                      onClick={() => onTogglePin(msg.id)}
                      title={msg.isPinned ? 'Unpin drop' : 'Pin drop'}
                      className={`p-1.5 rounded-lg transition-colors ${
                        msg.isPinned
                          ? 'text-indigo-400 bg-indigo-500/10 border border-indigo-500/10'
                          : 'text-slate-500 hover:text-white hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <Pin size={13} />
                    </button>

                    <button
                      onClick={() => onToggleFavorite(msg.id)}
                      title={msg.isFavorite ? 'Unstar' : 'Star important'}
                      className={`p-1.5 rounded-lg transition-colors ${
                        msg.isFavorite
                          ? 'text-amber-400 bg-amber-500/10 border border-amber-500/10'
                          : 'text-slate-500 hover:text-white hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <Star size={13} fill={msg.isFavorite ? 'currentColor' : 'none'} />
                    </button>

                    <button
                      onClick={() => onCopy(msg.text)}
                      disabled={isEncryptedPlaceholder}
                      title="Copy text"
                      className={`p-1.5 rounded-lg transition-colors flex items-center gap-1 text-xs font-semibold ${
                        isCopied
                          ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/10'
                          : 'text-slate-500 hover:text-white hover:bg-white/5 border border-transparent disabled:opacity-50'
                      }`}
                    >
                      {isCopied ? <Check size={13} /> : <Copy size={13} />}
                      {isCopied && <span className="text-[10px]">Copied</span>}
                    </button>

                    <button
                      onClick={() => onDelete(msg.id)}
                      title="Delete drop"
                      className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors border border-transparent"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
