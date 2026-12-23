import { loadSetting, saveSetting } from "@/lib/settingsStore";
import React, { createContext, useContext, useState, ReactNode } from "react";
import { PriorityConfig, defaultPriorityConfig } from "@/utils/priorityEngine";

interface PriorityConfigContextType {
  config: PriorityConfig;
  updateConfig: (config: PriorityConfig) => void;
}

const PriorityConfigContext = createContext<PriorityConfigContextType | undefined>(undefined);

export function PriorityConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<PriorityConfig>(() => loadSetting("priority", defaultPriorityConfig));
  const updateConfig = (next: PriorityConfig) => { setConfig(next); saveSetting("priority", next); };

  return (
    <PriorityConfigContext.Provider value={{ config, updateConfig }}>
      {children}
    </PriorityConfigContext.Provider>
  );
}

export function usePriorityConfig() {
  const ctx = useContext(PriorityConfigContext);
  if (!ctx) throw new Error("usePriorityConfig must be used within PriorityConfigProvider");
  return ctx;
}
