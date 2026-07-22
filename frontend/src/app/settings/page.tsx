"use client";

import { useEffect, useState } from "react";
import Card from "@/components/Card";
import { api, SettingsOut } from "@/lib/api";

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsOut | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.getSettings().then(setSettings);
  }, []);

  async function handleSave() {
    if (!settings) return;
    setSaving(true);
    setSaved(false);
    const updated = await api.updateSettings({
      default_capital: settings.default_capital,
      default_commission_pct: settings.default_commission_pct,
      default_slippage_pct: settings.default_slippage_pct,
      rf_annual: settings.rf_annual,
    });
    setSettings(updated);
    setSaving(false);
    setSaved(true);
  }

  if (!settings) return <div className="text-text-secondary">Loading...</div>;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold tracking-tight">Settings</h1>

      <Card>
        <div className="mb-3 text-sm font-medium text-text-secondary">Upstox</div>
        <div className="flex flex-col gap-2 text-sm">
          <div className="flex items-center gap-3">
            <span className="w-40 text-text-secondary">API key</span>
            <span className="font-data">{settings.upstox_api_key_masked}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="w-40 text-text-secondary">Token status</span>
            <span>{settings.upstox_token_status}</span>
          </div>
        </div>
      </Card>

      <Card>
        <div className="mb-3 text-sm font-medium text-text-secondary">Defaults</div>
        <div className="flex flex-col gap-3 text-sm">
          <label className="flex items-center gap-3">
            <span className="w-40 text-text-secondary">Default capital</span>
            <input
              type="number"
              className="font-data w-40 rounded-md border border-border bg-page px-2 py-1 transition-colors duration-150 focus:border-border-strong focus:outline-none"
              value={settings.default_capital}
              onChange={(e) => setSettings({ ...settings, default_capital: Number(e.target.value) })}
            />
          </label>
          <label className="flex items-center gap-3">
            <span className="w-40 text-text-secondary">Commission %</span>
            <input
              type="number"
              step="0.01"
              className="font-data w-40 rounded-md border border-border bg-page px-2 py-1 transition-colors duration-150 focus:border-border-strong focus:outline-none"
              value={settings.default_commission_pct}
              onChange={(e) => setSettings({ ...settings, default_commission_pct: Number(e.target.value) })}
            />
          </label>
          <label className="flex items-center gap-3">
            <span className="w-40 text-text-secondary">Slippage %</span>
            <input
              type="number"
              step="0.01"
              className="font-data w-40 rounded-md border border-border bg-page px-2 py-1 transition-colors duration-150 focus:border-border-strong focus:outline-none"
              value={settings.default_slippage_pct}
              onChange={(e) => setSettings({ ...settings, default_slippage_pct: Number(e.target.value) })}
            />
          </label>
          <label className="flex items-center gap-3">
            <span className="w-40 text-text-secondary">Risk-free rate (annual %)</span>
            <input
              type="number"
              step="0.1"
              className="font-data w-40 rounded-md border border-border bg-page px-2 py-1 transition-colors duration-150 focus:border-border-strong focus:outline-none"
              value={settings.rf_annual}
              onChange={(e) => setSettings({ ...settings, rf_annual: Number(e.target.value) })}
            />
          </label>
          <div>
            <button
              onClick={handleSave}
              disabled={saving}
              className="rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-page hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
            {saved && <span className="ml-3 text-sm text-gain">Saved.</span>}
          </div>
        </div>
      </Card>

      <Card>
        <div className="mb-3 text-sm font-medium text-text-secondary">Database</div>
        <div className="text-sm text-text-secondary">
          Postgres · {settings.db_name} · {settings.db_host}
        </div>
      </Card>
    </div>
  );
}
