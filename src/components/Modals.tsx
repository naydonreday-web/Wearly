import React, { useState } from 'react';
import { Download, Globe, ShieldCheck, Trash2, X } from 'lucide-react';
import { User } from 'firebase/auth';
import { RegionOption, SUPPORTED_REGIONS } from '../types/wearly';
import { PWAInstallButton } from './PWAInstallButton';

const ModalShell: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, onClose, children }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
    role="dialog"
    aria-modal="true"
  >
    <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-slate-800 min-h-[38px] min-w-[38px] flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

/* ============================================================================
 * 1. Google Sign-In & Guest Migration Modal
 * ========================================================================== */
export const AuthModal: React.FC<{
  hasGuestData: boolean;
  onGoogleSignIn: (migrateGuestData: boolean) => Promise<void>;
  onClose: () => void;
}> = ({ hasGuestData, onGoogleSignIn, onClose }) => {
  const [migrateConsent, setMigrateConsent] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await onGoogleSignIn(hasGuestData && migrateConsent);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell title="Continue with Wearly" onClose={onClose}>
      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        Wearly is free to use. Sign in with Google to remove the 30-minute guest trial limit and keep your conversation history, preferences, and bookmarks across devices.
      </p>

      {hasGuestData && (
        <label className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={migrateConsent}
            onChange={(e) => setMigrateConsent(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>
            Transfer my current guest conversation, preferences, and bookmarks into my Google account.
          </span>
        </label>
      )}

      {error && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="mt-5 flex flex-col gap-2.5">
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleSignIn()}
          className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-slate-900 dark:bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors disabled:opacity-50 min-h-[46px]"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
            />
          </svg>
          <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
        </button>
        <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
          Wearly is an 18+ service and does not send push or marketing notifications.
        </p>
      </div>
    </ModalShell>
  );
};

/* ============================================================================
 * 2. Age Verification Gate Modal (18+ per PRD §12.5)
 * ========================================================================== */
export const AgeGateModal: React.FC<{
  onConfirm18Plus: () => void;
  onCancel: () => void;
}> = ({ onConfirm18Plus, onCancel }) => (
  <ModalShell title="Confirm you are 18 or older" onClose={onCancel}>
    <div className="flex items-start gap-3">
      <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        Wearly is designed exclusively for adults aged 18 and over. Please confirm that you are at least 18 years old before starting an AI styling session.
      </p>
    </div>
    <div className="mt-6 flex items-center justify-end gap-2.5">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px]"
      >
        Not now
      </button>
      <button
        type="button"
        onClick={onConfirm18Plus}
        className="rounded-xl bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 min-h-[40px]"
      >
        I confirm I am 18+
      </button>
    </div>
  </ModalShell>
);

/* ============================================================================
 * 3. Affiliate Disclosure Modal (PRD §10)
 * ========================================================================== */
export const AffiliateDisclosureModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalShell title="Affiliate Disclosure & Neutrality" onClose={onClose}>
    <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
      <p>
        Wearly is free to use and funded through qualifying affiliate purchases. There are no subscriptions or paid memberships.
      </p>
      <p>
        When you click a product link marked <strong>Affiliate</strong> and complete a qualifying purchase at the retailer, Wearly may earn a commission at no additional cost to you.
      </p>
      <p>
        <strong>Commercial neutrality:</strong> Affiliate commission never influences recommendation ranking. Products from official stores, independent retailers, marketplaces, and secondhand platforms are evaluated solely on suitability, quality signals, budget fit, and availability.
      </p>
      <p>
        <strong>Transparent redirects:</strong> Product links route through Wearly&apos;s redirect page, which displays the exact destination domain and affiliate status before opening the retailer.
      </p>
    </div>
  </ModalShell>
);

/* ============================================================================
 * 4. Help & Support Modal
 * ========================================================================== */
export const HelpSupportModal: React.FC<{
  aiAvailable: boolean | null;
  onClose: () => void;
}> = ({ aiAvailable, onClose }) => (
  <ModalShell title="Help & Support" onClose={onClose}>
    <div className="space-y-3.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
      <div>
        <h3 className="font-semibold text-slate-900 dark:text-white">How Wearly works</h3>
        <p className="mt-1 text-xs">
          Describe an occasion, budget, lifestyle, or upload an outfit/item photo (up to 5 MB). Wearly builds a head-to-toe outfit breakdown or searches live retailers for suitable items.
        </p>
      </div>
      <div>
        <h3 className="font-semibold text-slate-900 dark:text-white">Image privacy</h3>
        <p className="mt-1 text-xs">
          Uploaded images are discarded from Wearly&apos;s server memory immediately after analysis. Note that transient processing by the external AI provider is governed by that provider&apos;s API policy.
        </p>
      </div>
      <div>
        <h3 className="font-semibold text-slate-900 dark:text-white">Service availability</h3>
        <p className="mt-1 text-xs">
          AI styling service status:{' '}
          <span className="font-medium text-slate-900 dark:text-white">
            {aiAvailable === false ? 'Temporarily unavailable (non-AI features remain active)' : 'Operational'}
          </span>
        </p>
      </div>
    </div>
  </ModalShell>
);

/* ============================================================================
 * 5. Settings & Privacy Controls Modal (PRD §3.4, §12.3, §15)
 * ========================================================================== */
export const SettingsPrivacyModal: React.FC<{
  user: User | null;
  region: RegionOption;
  ageConfirmed: boolean;
  onChangeRegion: (region: RegionOption) => void;
  onConfirmAge: () => void;
  onExportData: () => Promise<void>;
  onDeleteConversations: () => Promise<void>;
  onDeleteAccountOrGuestData: () => Promise<void>;
  onClose: () => void;
}> = ({
  user,
  region,
  ageConfirmed,
  onChangeRegion,
  onConfirmAge,
  onExportData,
  onDeleteConversations,
  onDeleteAccountOrGuestData,
  onClose,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setBusy(true);
    setFeedbackMsg(null);
    try {
      await fn();
      setFeedbackMsg(successText);
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="Settings & Privacy" onClose={onClose}>
      <div className="space-y-5">
        {/* Shopping Region (Manual selection, no geolocation permissions) */}
        <div>
          <label
            htmlFor="settings-region"
            className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
          >
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <span>Country / Shopping region</span>
          </label>
          <select
            id="settings-region"
            value={region.code}
            onChange={(e) => {
              const found = SUPPORTED_REGIONS.find((r) => r.code === e.target.value);
              if (found) onChangeRegion(found);
            }}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-900 dark:text-slate-100"
          >
            {SUPPORTED_REGIONS.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name} ({r.currency})
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Wearly never requests device GPS permissions. Change your region manually anytime.
          </p>
        </div>

        {/* PWA Install Option */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
          <div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Install Wearly PWA
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Launch Wearly from your home screen with offline access to saved items.
            </div>
          </div>
          <PWAInstallButton />
        </div>

        {/* Age Attestation */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
          <div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Age requirement (18+)
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {ageConfirmed ? 'Confirmed 18 or older' : 'Pending confirmation'}
            </div>
          </div>
          {!ageConfirmed && (
            <button
              type="button"
              onClick={onConfirmAge}
              className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-medium text-white"
            >
              Confirm 18+
            </button>
          )}
        </div>

        {/* User Data Controls */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Your data &amp; privacy controls
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction(onExportData, 'Personal data exported as JSON.')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export my data</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(onDeleteConversations, 'All conversations deleted.')
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete conversations</span>
            </button>
          </div>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline pt-1"
            >
              {user ? 'Permanently delete account & all data' : 'Clear all local guest data'}
            </button>
          ) : (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-3 space-y-2">
              <p className="text-xs text-rose-800 dark:text-rose-200">
                {user
                  ? 'This permanently deletes your profile, conversations, preferences, and bookmarks.'
                  : 'This clears your local guest conversations, preferences, and bookmarks.'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(async () => {
                      await onDeleteAccountOrGuestData();
                      setConfirmDelete(false);
                      onClose();
                    }, 'Deleted.')
                  }
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Confirm permanent deletion
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {feedbackMsg && (
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">{feedbackMsg}</p>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
