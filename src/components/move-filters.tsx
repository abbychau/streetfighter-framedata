"use client";

import { SearchIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { BLOCK_FILTERS, PROPERTY_FILTERS, SECTIONS, type BlockFilter, type MoveFilter, type PropertyFilter } from "@/lib/types";
import { usePersistedFlag } from "@/lib/use-persisted";
import { useLanguage } from "./language";

export function useDisplayOptions() {
  const [numpad, setNumpad] = usePersistedFlag("numpad");
  const [gauges, setGauges] = usePersistedFlag("gauges");
  const [modern, setModern] = usePersistedFlag("modern");
  return { numpad, setNumpad, gauges, setGauges, modern, setModern };
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
  options: { value: string; label: string }[];
}) {
  const { t } = useLanguage();
  const items = [{ value: "all", label: t.filter.all(label) }, ...options];
  return (
    <Select items={items} value={value ?? "all"} onValueChange={(v) => onChange(v === "all" ? null : v)}>
      <SelectTrigger size="sm" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function MoveFilters({
  filter,
  onChange,
  display,
  placeholder,
  children,
  tools,
}: {
  filter: MoveFilter;
  onChange: (patch: Partial<MoveFilter>) => void;
  display: ReturnType<typeof useDisplayOptions>;
  placeholder: string;
  children?: ReactNode;
  /** 放在顯示選項前面的按鈕 */
  tools?: ReactNode;
}) {
  const { t: { filter: t, sections } } = useLanguage();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ToggleGroup
        size="sm"
        variant="outline"
        spacing={0}
        aria-label={t.mode}
        value={[filter.modernMissing ? "missing" : display.modern ? "modern" : "classic"]}
        onValueChange={([v]) => {
          if (!v) return;
          // 「現代沒有的招式」只是篩選，不改動使用者選擇的模式
          onChange({ modernMissing: v === "missing" });
          if (v !== "missing" && (v === "modern") !== display.modern) display.setModern(v === "modern");
        }}
      >
        <ToggleGroupItem value="classic">{t.classic}</ToggleGroupItem>
        <ToggleGroupItem value="modern">{t.modern}</ToggleGroupItem>
        <ToggleGroupItem value="missing">{t.modernMissing}</ToggleGroupItem>
      </ToggleGroup>
      <div className="relative w-full sm:w-64">
        <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label={t.search}
          className="h-8 pl-8"
          placeholder={placeholder}
          value={filter.q}
          onChange={(e) => onChange({ q: e.target.value })}
        />
      </div>
      <ToggleGroup
        multiple
        size="sm"
        variant="outline"
        spacing={0}
        aria-label={t.section}
        className="max-w-full overflow-x-auto"
        value={filter.sections}
        onValueChange={(v) => onChange({ sections: v as string[] })}
      >
        {SECTIONS.map((s) => (
          <ToggleGroupItem key={s} value={s}>
            {sections[s]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {children}
      <FilterSelect
        label={t.block}
        value={filter.block}
        onChange={(v) => onChange({ block: v as BlockFilter | null })}
        options={BLOCK_FILTERS.map((b) => ({ value: b, label: t.blockOptions[b] }))}
      />
      <FilterSelect
        label={t.property}
        value={filter.property}
        onChange={(v) => onChange({ property: v as PropertyFilter | null })}
        options={PROPERTY_FILTERS.map((p) => ({ value: p, label: t.properties[p] }))}
      />
      <Toggle size="sm" variant="outline" pressed={filter.cancel} onPressedChange={(v) => onChange({ cancel: v })}>
        {t.cancel}
      </Toggle>
      <div className="flex flex-wrap gap-2 sm:ml-auto">
        {tools}
        <Toggle size="sm" variant="outline" pressed={display.numpad} onPressedChange={display.setNumpad}>
          {t.numpad}
        </Toggle>
        <Toggle size="sm" variant="outline" pressed={display.gauges} onPressedChange={display.setGauges}>
          {t.gauges}
        </Toggle>
      </div>
    </div>
  );
}
