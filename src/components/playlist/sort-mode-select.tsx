"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SortMode } from "@/types";

const LABELS: Record<SortMode, string> = {
  DATE_DESC: "Newest first",
  DATE_ASC: "Oldest first",
  MANUAL: "Manual order",
};

export function SortModeSelect({ value, onChange }: { value: SortMode; onChange: (mode: SortMode) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as SortMode)}>
      <SelectTrigger className="w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(LABELS) as SortMode[]).map((mode) => (
          <SelectItem key={mode} value={mode}>
            {LABELS[mode]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
