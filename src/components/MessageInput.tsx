import React, { useState, useRef, useEffect } from 'react';
import { Send, Clipboard, Eraser, Sparkles } from 'lucide-react';

interface MessageInputProps {
  onSendMessage: (text: string) => void;
  onInstantPasteSync?: (text: string) => void;
}

export default function MessageInput({ onSendMessage, onInstantPasteSync }: MessageInputProps) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-grow textarea heights
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 240)}px`;
    }
  }, [text]);

  const handleSend = () => {
    if (!text.trim()) return;
    onSendMessage(text.trim());
    setText('');
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends the message, Shift+Enter adds a new line
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClear = () => {
    setText('');
    textareaRef.current?.focus();
  };

  const handlePasteFromBrowserClipboard = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const clipboardText = await navigator.clipboard.readText();
        if (clipboardText) {
          setText(clipboardText);
          textareaRef.current?.focus();
        }
      } else {
        alert('Clipboard access not fully supported in this iframe. Try copying and pasting with keyboard shortcuts (Ctrl+V).');
      }
    } catch (err) {
      console.warn('Could not read from clipboard:', err);
    }
  };

  return (
    <div className="bg-[#1C1C24] border border-white/5 rounded-3xl p-4 shadow-lg space-y-3">
      <div className="relative">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type links, commands, notes, or paste anything to drop..."
          rows={1}
          className="w-full pl-2 pr-12 py-2 bg-transparent text-sm text-white placeholder-slate-600 focus:outline-none resize-none font-sans min-h-[40px] max-h-[240px]"
        />
        
        {text && (
          <button
            onClick={handleClear}
            title="Clear text"
            className="absolute right-2 top-2 p-1.5 text-slate-500 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
          >
            <Eraser size={14} />
          </button>
        )}
      </div>

      <div className="flex items-center justify-between pt-2.5 border-t border-white/5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePasteFromBrowserClipboard}
            title="Paste from clipboard"
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 rounded-xl border border-white/5 transition-colors"
          >
            <Clipboard size={14} className="text-indigo-400" />
            <span>Paste Clip</span>
          </button>
          
          {text.length > 0 && (
            <span className="text-[10px] text-slate-500 font-mono px-2">
              {text.length} chars
            </span>
          )}
        </div>

        <button
          onClick={handleSend}
          disabled={!text.trim()}
          className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl disabled:opacity-40 transition-all shadow-md shadow-indigo-600/10 flex items-center gap-1.5"
        >
          <span>SEND DROP</span>
          <Send size={11} />
        </button>
      </div>
    </div>
  );
}
