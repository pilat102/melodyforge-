"use client";

import { useState } from "react";
import { MidiGeneratorForm } from "@/components/midi-generator-form";
import { VocalGeneratorForm } from "@/components/vocal-generator-form";
import { MidiUploadForm } from "@/components/midi-upload-form";
import { Sparkles, Mic, Upload } from "lucide-react";

type Tab = "midi" | "vocal" | "upload";

const TABS: { key: Tab; label: string; icon: typeof Sparkles }[] = [
  { key: "midi", label: "MIDI-инструменты", icon: Sparkles },
  { key: "vocal", label: "Генерация вокала", icon: Mic },
  { key: "upload", label: "Свои треки", icon: Upload },
];

export function GeneratorTabs() {
  const [activeTab, setActiveTab] = useState<Tab>("midi");

  return (
    <div className="space-y-6">
      <div className="flex gap-1 rounded-lg border bg-muted/30 p-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "midi" && <MidiGeneratorForm />}
      {activeTab === "vocal" && <VocalGeneratorForm />}
      {activeTab === "upload" && <MidiUploadForm />}
    </div>
  );
}
