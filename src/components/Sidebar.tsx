import React from 'react';
import {
  Bookmark,
  ChevronRight,
  Clock,
  HelpCircle,
  Home,
  Info,
  LogOut,
  MessageSquare,
  Moon,
  Plus,
  Settings,
  Sliders,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { NavSection } from '../types/wearly';
import { WearlyStarMark } from './WearlyLogo';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onNewConversation: () => void;
  user: User | null;
  guestRemainingSeconds: number;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onOpenAffiliateModal: () => void;
  onOpenHelpModal: () => void;
  onOpenSettingsModal: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  bookmarksCount: number;
  conversationsCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  onNewConversation,
  user,
  guestRemainingSeconds,
  onOpenAuth,
  onSignOut,
  onOpenAffiliateModal,
  onOpenHelpModal,
  onOpenSettingsModal,
  darkMode,
  onToggleDarkMode,
  bookmarksCount,
  conversationsCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const navItems: Array<{ id: NavSection; label: string; icon: React.FC<{ className?: string }>; count?: number }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'conversations', label: 'Conversations', icon: MessageSquare, count: conversationsCount },
    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark, count: bookmarksCount },
    { id: 'preferences', label: 'Preferences', icon: Sliders },
  ];

  const handleNav = (id: NavSection) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-950 border-r border-slate-200/80 dark:border-slate-800/80 px-3.5 py-4 select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-1.5 mb-4">
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-start gap-2 text-left group"
        >
          <WearlyStarMark className="w-6 h-6 text-slate-900 dark:text-white mt-0.5 shrink-0" />
          <div>
            <div className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-none">
              Wearly
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Your AI Style Buddy
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] flex items-center justify-center"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary New Conversation CTA */}
      <button
        type="button"
        onClick={() => {
          onNewConversation();
          onCloseMobile();
        }}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors min-h-[42px] whitespace-nowrap shadow-xs"
      >
        <Plus className="w-4 h-4 shrink-0" />
        <span>New conversation</span>
      </button>

      {/* Primary Navigation */}
      <nav className="mt-4 space-y-1" aria-label="Primary navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors min-h-[40px] ${
                active
                  ? 'bg-slate-100 text-slate-900 dark:bg-slate-800/90 dark:text-white'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className="text-xs tabular-nums text-slate-400 dark:text-slate-500">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Guest Mode Countdown Card */}
      {!user && (
        <div className="mt-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 p-3.5">
          <div className="flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-slate-700 dark:text-slate-300 mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Guest mode
              </div>
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums mt-0.5">
                {guestRemainingSeconds > 0
                  ? `${formatCountdown(guestRemainingSeconds)} remaining`
                  : 'Trial expired'}
              </div>
            </div>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Create an account to save your conversations, preferences and bookmarks.
          </p>
          <button
            type="button"
            onClick={() => {
              onOpenAuth();
              onCloseMobile();
            }}
            className="mt-3 w-full rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors min-h-[38px]"
          >
            Create account
          </button>
        </div>
      )}

      {/* Spacer */}
      <div className="flex-1" />

      {/* Bottom Utility Links */}
      <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800/80 space-y-0.5">
        <button
          type="button"
          onClick={() => {
            onOpenAffiliateModal();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100 min-h-[36px]"
        >
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span>Affiliate disclosure</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenHelpModal();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100 min-h-[36px]"
        >
          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Help &amp; support</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSettingsModal();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100 min-h-[36px]"
        >
          <Settings className="w-3.5 h-3.5 shrink-0" />
          <span>Settings &amp; privacy</span>
        </button>

        {/* Theme Switcher */}
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="mt-1.5 w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[38px]"
        >
          <span className="flex items-center gap-2">
            {darkMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{darkMode ? 'Dark mode' : 'Light mode'}</span>
          </span>
          <span className="text-[11px] text-slate-400">Switch</span>
        </button>

        {/* User / Guest Profile Footer */}
        {user ? (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 px-2.5 py-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                  {(user.displayName || user.email || 'W')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user.displayName || 'Signed in'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user.email}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onOpenAuth();
              onCloseMobile();
            }}
            className="mt-2 w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[48px]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                <UserIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Guest
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Sign in to save your style
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[280px] max-w-[85vw] h-full z-10 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
