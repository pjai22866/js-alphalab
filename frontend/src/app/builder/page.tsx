"use client";

import { useState } from "react";
import ChatBuilderTab from "@/components/builder/ChatBuilderTab";
import PresetTab from "@/components/builder/PresetTab";
import VisualFlowTab from "@/components/builder/VisualFlowTab";
import WizardTab from "@/components/builder/WizardTab";
import { BuilderDraftProvider, useBuilderDraft } from "@/lib/builderDraft";

const TOP_TABS = ["wizard", "chat", "visual", "preset"] as const;
type TopTab = (typeof TOP_TABS)[number];
const TOP_TAB_LABELS: Record<TopTab, string> = {
  wizard: "Wizard",
  chat: "Chat builder",
  visual: "Visual flow",
  preset: "Preset + tweak",
};

function BuilderShell() {
  const draft = useBuilderDraft();
  const [activeTopTab, setActiveTopTab] = useState<TopTab>(TOP_TABS[0]);
  const [presetSelectedKey, setPresetSelectedKey] = useState<string | null>(null);
  const [presetPeriods, setPresetPeriods] = useState<Record<string, number>>({});

  function handleFromScratch() {
    draft.resetDraft();
    setPresetSelectedKey(null);
    setPresetPeriods({});
    setActiveTopTab("wizard");
  }

  return (
    <div className="flex flex-col gap-6 pb-16">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Strategy Builder</h1>
        <button
          onClick={draft.handleSaveTemplate}
          className="rounded-md border border-border px-3 py-1.5 text-sm text-text-secondary transition-colors duration-150 hover:bg-hover hover:text-text"
        >
          Save as template
        </button>
      </div>

      <div className="flex gap-2 border-b border-border pb-3">
        {TOP_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTopTab(tab)}
            className={`rounded-full px-3 py-1.5 text-sm transition-colors duration-150 ${
              activeTopTab === tab
                ? "bg-accent-pill-bg text-accent-pill-text"
                : "text-text-secondary hover:text-text"
            }`}
          >
            {TOP_TAB_LABELS[tab]}
          </button>
        ))}
      </div>

      {activeTopTab === "wizard" && <WizardTab />}
      {activeTopTab === "chat" && (
        <ChatBuilderTab onSwitchToWizard={() => setActiveTopTab("wizard")} />
      )}
      {activeTopTab === "visual" && <VisualFlowTab />}
      {activeTopTab === "preset" && (
        <PresetTab
          selectedKey={presetSelectedKey}
          setSelectedKey={setPresetSelectedKey}
          periods={presetPeriods}
          setPeriods={setPresetPeriods}
          onFromScratch={handleFromScratch}
        />
      )}
    </div>
  );
}

export default function BuilderPage() {
  return (
    <BuilderDraftProvider>
      <BuilderShell />
    </BuilderDraftProvider>
  );
}
