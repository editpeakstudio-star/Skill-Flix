import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { copyToClipboard } from '../../lib/clipboard';
import {
  fetchCloudinarySettings,
  fetchGatewayStatus,
  isValidUpiId,
  saveCloudinarySettings,
  testCloudinaryConnection,
} from '../../lib/paymentService';
import type {
  PaymentConfig,
  PaymentGatewayMode,
  PaymentGatewayProvider,
  PaymentGatewayStatus,
} from '../../types';

interface AdminPaymentSettingsProps {
  onActivity?: (title: string, detail: string) => void;
}

export const AdminPaymentSettings: React.FC<AdminPaymentSettingsProps> = ({ onActivity }) => {
  const { paymentConfig, updatePaymentConfig, notify } = useApp();

  const [draft, setDraft] = useState<PaymentConfig>(paymentConfig);
  const [saving, setSaving] = useState(false);
  const [checkingServer, setCheckingServer] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<PaymentGatewayStatus | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Cloudinary state
  const [cldCloudName, setCldCloudName] = useState('onttezw8');
  const [cldApiKey, setCldApiKey] = useState('918924698723274');
  const [cldApiSecret, setCldApiSecret] = useState('');
  const [cldFolder, setCldFolder] = useState('skillflix_payments');
  const [cldConnected, setCldConnected] = useState<boolean | null>(null);
  const [cldTesting, setCldTesting] = useState(false);
  const [cldSaving, setCldSaving] = useState(false);

  useEffect(() => {
    setDraft(paymentConfig);
  }, [paymentConfig]);

  useEffect(() => {
    fetchCloudinarySettings()
      .then((cfg) => {
        if (cfg.cloudName) setCldCloudName(cfg.cloudName);
        if (cfg.apiKey) setCldApiKey(cfg.apiKey);
        if (cfg.folder) setCldFolder(cfg.folder);
        if (cfg.hasApiSecret) setCldConnected(true);
      })
      .catch(() => {});
  }, []);

  const checkServerStatus = async () => {
    setCheckingServer(true);
    try {
      const status = await fetchGatewayStatus();
      setGatewayStatus(status);
    } finally {
      setCheckingServer(false);
    }
  };

  useEffect(() => {
    void checkServerStatus();
  }, []);

  const handleTestCloudinary = async () => {
    setCldTesting(true);
    try {
      const res = await testCloudinaryConnection({
        cloudName: cldCloudName,
        apiKey: cldApiKey,
        apiSecret: cldApiSecret,
        folder: cldFolder,
      });
      setCldConnected(res.connected);
      if (res.connected) {
        notify('Cloudinary Connected', res.message || 'Connection test successful.');
      } else {
        notify('Connection Failed', res.error || 'Could not connect to Cloudinary.', 'error');
      }
    } catch (err) {
      setCldConnected(false);
      notify('Connection Error', err instanceof Error ? err.message : 'Test failed', 'error');
    } finally {
      setCldTesting(false);
    }
  };

  const handleSaveCloudinary = async () => {
    setCldSaving(true);
    try {
      await saveCloudinarySettings({
        cloudName: cldCloudName,
        apiKey: cldApiKey,
        apiSecret: cldApiSecret,
        folder: cldFolder,
      });
      notify('Cloudinary Saved', 'Cloudinary configuration updated successfully on server.');
      onActivity?.('Updated Cloudinary Configuration', `Cloud Name: ${cldCloudName} · Folder: ${cldFolder}`);
      setCldApiSecret('');
      const res = await testCloudinaryConnection({
        cloudName: cldCloudName,
        apiKey: cldApiKey,
        apiSecret: cldApiSecret,
        folder: cldFolder,
      });
      setCldConnected(res.connected);
    } catch (err) {
      notify('Save Failed', err instanceof Error ? err.message : 'Could not save configuration', 'error');
    } finally {
      setCldSaving(false);
    }
  };

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/payments/webhook`
      : '/api/payments/webhook';

  const handleCopyWebhook = async () => {
    const ok = await copyToClipboard(webhookUrl);
    if (ok) {
      setCopiedWebhook(true);
      notify('Webhook URL copied', webhookUrl);
      window.setTimeout(() => setCopiedWebhook(false), 2000);
    } else {
      notify('Copy failed', 'Please copy the webhook URL manually.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.manualEnabled && !isValidUpiId(draft.upiId)) {
      notify('Invalid UPI ID', 'Enter a valid UPI ID such as rg570251-1@oksbi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updatePaymentConfig(draft);
      onActivity?.(
        'Updated payment settings',
        `Manual: ${draft.manualEnabled ? 'ON' : 'OFF'} · Auto: ${draft.autoEnabled ? 'ON' : 'OFF'} · UPI: ${draft.upiId}`
      );
    } catch (err) {
      notify(
        'Could not save payment settings',
        err instanceof Error ? err.message : 'Please verify admin permissions.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const cardSurface =
    'rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0E172B]';
  const inputCls =
    'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-white/10 dark:bg-[#0A1122] dark:text-white';

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {/* Live Server Gateway Health Banner */}
      <div className={`${cardSurface} p-4`}>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            {gatewayStatus?.configured ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
            ) : (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
            )}
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {gatewayStatus?.configured
                  ? `Server Gateway Connected (${gatewayStatus.provider.toUpperCase()} · ${gatewayStatus.mode})`
                  : 'Automatic Gateway Awaiting Server Credentials'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {gatewayStatus?.configured
                  ? `Webhook secret: ${gatewayStatus.webhookConfigured ? 'Configured' : 'Missing'} · Auto Firestore unlock: ${gatewayStatus.firestoreAdminConfigured ? 'Ready' : 'Needs service account'}`
                  : 'Secret API keys are never stored in Firestore or frontend code. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET in server environment variables.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void checkServerStatus()}
            disabled={checkingServer}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-white/12 dark:hover:bg-white/[0.04]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingServer ? 'animate-spin' : ''}`} />
            Check Status
          </button>
        </div>
      </div>

      {/* Manual UPI Configuration */}
      <div className={`${cardSurface} p-5 space-y-4`}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 text-cyan-500" />
            <div>
              <h3 className="text-sm font-bold">Manual UPI Payment</h3>
              <p className="text-[11px] text-slate-500">
                Students send payment to your UPI ID and submit UTR + screenshot for review.
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={draft.manualEnabled}
              onChange={(e) => setDraft((p) => ({ ...p, manualEnabled: e.target.checked }))}
              className="h-4 w-4 rounded accent-blue-600"
            />
            {draft.manualEnabled ? 'Enabled' : 'Disabled'}
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              UPI ID
            </label>
            <input
              type="text"
              value={draft.upiId}
              onChange={(e) => setDraft((p) => ({ ...p, upiId: e.target.value }))}
              placeholder="rg570251-1@oksbi"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Payee Display Name
            </label>
            <input
              type="text"
              value={draft.payeeName}
              onChange={(e) => setDraft((p) => ({ ...p, payeeName: e.target.value }))}
              placeholder="SKILL FLIX"
              className={inputCls}
            />
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={draft.requireScreenshot}
            onChange={(e) => setDraft((p) => ({ ...p, requireScreenshot: e.target.checked }))}
            className="h-4 w-4 rounded accent-blue-600"
          />
          Require students to upload a payment screenshot (review aid only; bank confirmation required)
        </label>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Manual Payment Instructions
          </label>
          <textarea
            rows={3}
            maxLength={1000}
            value={draft.manualInstructions}
            onChange={(e) => setDraft((p) => ({ ...p, manualInstructions: e.target.value }))}
            className={inputCls}
          />
        </div>
      </div>

      {/* Automatic Payment Gateway Configuration */}
      <div className={`${cardSurface} p-5 space-y-4`}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <CreditCard className="h-4 w-4 text-blue-500" />
            <div>
              <h3 className="text-sm font-bold">Automatic Payment Gateway</h3>
              <p className="text-[11px] text-slate-500">
                Real online checkout verified via signed server-side webhooks.
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={draft.autoEnabled}
              onChange={(e) => setDraft((p) => ({ ...p, autoEnabled: e.target.checked }))}
              className="h-4 w-4 rounded accent-blue-600"
            />
            {draft.autoEnabled ? 'Enabled' : 'Disabled'}
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Gateway Provider
            </label>
            <select
              value={draft.gatewayProvider}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  gatewayProvider: e.target.value as PaymentGatewayProvider,
                }))
              }
              className={inputCls}
            >
              <option value="razorpay">Razorpay</option>
              <option value="cashfree">Cashfree (Upcoming)</option>
              <option value="stripe">Stripe (Upcoming)</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Gateway Mode
            </label>
            <select
              value={draft.gatewayMode}
              onChange={(e) =>
                setDraft((p) => ({ ...p, gatewayMode: e.target.value as PaymentGatewayMode }))
              }
              className={inputCls}
            >
              <option value="test">Test / Sandbox</option>
              <option value="live">Live Production</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Public Key ID (Non-Secret)
            </label>
            <input
              type="text"
              value={draft.publicKeyId}
              onChange={(e) => setDraft((p) => ({ ...p, publicKeyId: e.target.value }))}
              placeholder="rzp_test_..."
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Signed Webhook URL
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={webhookUrl}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700 dark:border-white/10 dark:bg-[#0A1122] dark:text-slate-300"
            />
            <button
              type="button"
              onClick={() => void handleCopyWebhook()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-white/12 dark:hover:bg-white/[0.04]"
            >
              {copiedWebhook ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedWebhook ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Configure this URL in your Razorpay dashboard webhook settings with event{' '}
            <code className="font-mono">payment.captured</code>. Never paste secret keys here.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Automatic Payment Instructions
          </label>
          <textarea
            rows={2}
            maxLength={1000}
            value={draft.autoInstructions}
            onChange={(e) => setDraft((p) => ({ ...p, autoInstructions: e.target.value }))}
            className={inputCls}
          />
        </div>
      </div>

      {/* Cloudinary Configuration */}
      <div className={`${cardSurface} p-5 space-y-4`}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-4 w-4 text-purple-500" />
            <div>
              <h3 className="text-sm font-bold">Cloudinary Configuration</h3>
              <p className="text-[11px] text-slate-500">
                Secure cloud image storage for student payment verification receipts.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                cldConnected === true
                  ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                  : cldConnected === false
                    ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                    : 'bg-slate-500/15 text-slate-400 border border-slate-500/30'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${cldConnected === true ? 'bg-emerald-500' : cldConnected === false ? 'bg-rose-500' : 'bg-slate-400'}`} />
              {cldConnected === true ? 'Connected' : cldConnected === false ? 'Not Connected' : 'Status Unknown'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Cloud Name
            </label>
            <input
              type="text"
              value={cldCloudName}
              onChange={(e) => setCldCloudName(e.target.value)}
              placeholder="onttezw8"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              API Key
            </label>
            <input
              type="text"
              value={cldApiKey}
              onChange={(e) => setCldApiKey(e.target.value)}
              placeholder="918924698723274"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              API Secret <span className="font-normal text-slate-400">(leave blank to keep existing)</span>
            </label>
            <input
              type="password"
              value={cldApiSecret}
              onChange={(e) => setCldApiSecret(e.target.value)}
              placeholder="••••••••••••••••"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Upload Folder
            </label>
            <input
              type="text"
              value={cldFolder}
              onChange={(e) => setCldFolder(e.target.value)}
              placeholder="skillflix_payments"
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={cldTesting}
            onClick={() => void handleTestCloudinary()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-white/12 dark:hover:bg-white/[0.04] disabled:opacity-50"
          >
            {cldTesting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Test Connection
          </button>
          <button
            type="button"
            disabled={cldSaving}
            onClick={() => void handleSaveCloudinary()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-700 disabled:opacity-50"
          >
            {cldSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save Configuration
          </button>
        </div>
      </div>

      {/* Support Details */}
      <div className={`${cardSurface} p-5 space-y-4`}>
        <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3 dark:border-white/[0.08]">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <div>
            <h3 className="text-sm font-bold">Payment Support Details</h3>
            <p className="text-[11px] text-slate-500">
              Shown to students on checkout and Order History for payment help.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Support Email
            </label>
            <input
              type="email"
              value={draft.supportEmail}
              onChange={(e) => setDraft((p) => ({ ...p, supportEmail: e.target.value }))}
              placeholder="support@skillflix.in"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Support WhatsApp / Phone
            </label>
            <input
              type="text"
              value={draft.supportWhatsapp}
              onChange={(e) => setDraft((p) => ({ ...p, supportWhatsapp: e.target.value }))}
              placeholder="+91 98XXXXXXXX"
              className={inputCls}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11px] text-slate-500">
          Stored centrally in Firestore (<code className="font-mono">settings/paymentConfig</code>)
          {draft.updatedAt ? ` · Last updated ${new Date(draft.updatedAt).toLocaleString()}` : ''}.
        </p>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save Payment Settings
        </button>
      </div>
    </form>
  );
};
