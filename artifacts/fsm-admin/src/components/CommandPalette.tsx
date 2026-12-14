import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useListAssets, getListAssetsQueryKey } from "@workspace/api-client-react";
import { Search, Truck, Caravan, Hammer, Boxes, CornerDownLeft, Plus, Wrench } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import type { AssetExt } from "@/lib/extra-api";
import { cn } from "@/lib/utils";

export type PaletteNavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};
export type PaletteNavGroup = { label: string; items: PaletteNavItem[] };

type PaletteAsset = {
  id: number;
  kind: "TRUCK" | "EQUIPMENT";
  slug: string;
  name: string;
  brand?: string | null;
  model?: string | null;
  identifier?: string | null;
  status: string;
  departmentName?: string | null;
} & Partial<Pick<AssetExt, "category" | "customCategoryLabel" | "fleetTag" | "plate" | "assignedCrewName">>;

function assetIcon(a: PaletteAsset) {
  if (a.category === "TRAILER") return Caravan;
  if (a.category === "HANDHELD") return Hammer;
  if (a.kind === "TRUCK") return Truck;
  return Boxes;
}

/**
 * Global search / jump palette. Opens with ⌘K (Ctrl+K on Windows) or the
 * header search button. Lists every page the user can see, quick
 * actions, and — once the asset list has loaded — every truck and piece
 * of equipment, searchable by name, fleet tag, plate, VIN/serial, brand,
 * model, crew or department. Selecting an asset opens its detail page.
 *
 * Read-only: it only navigates. The asset query is enabled lazily on
 * first open so the palette costs nothing until it's used.
 */
export function CommandPalette({
  open,
  onOpenChange,
  groups,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: PaletteNavGroup[];
}) {
  const [, navigate] = useLocation();
  const [everOpened, setEverOpened] = useState(false);
  useEffect(() => {
    if (open) setEverOpened(true);
  }, [open]);

  const { data, isLoading } = useListAssets(
    {},
    { query: { queryKey: getListAssetsQueryKey({}), enabled: everOpened, staleTime: 60_000 } },
  );
  const assets = useMemo(() => (data?.assets ?? []) as unknown as PaletteAsset[], [data]);

  function go(href: string) {
    onOpenChange(false);
    // Let the dialog close before the route swaps so focus restores cleanly.
    setTimeout(() => navigate(href), 0);
  }

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search assets, pages, actions…" />
      <CommandList className="max-h-[min(70vh,520px)]">
        <CommandEmpty>
          {isLoading ? "Loading assets…" : "No matches."}
        </CommandEmpty>

        <CommandGroup heading="Quick actions">
          <CommandItem value="action new maintenance log repair service" onSelect={() => go("/maintenance?new=1")}>
            <Wrench className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>New maintenance log</span>
          </CommandItem>
          <CommandItem value="action add asset truck equipment" onSelect={() => go("/assets?new=1")}>
            <Plus className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>Add an asset</span>
          </CommandItem>
          <CommandItem value="action add shop supply" onSelect={() => go("/shop-supplies?new=1")}>
            <Boxes className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>Add a shop supply</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        {groups.map((g) => (
          <CommandGroup key={g.label} heading={g.label}>
            {g.items.map((item) => {
              const Icon = item.icon;
              return (
                <CommandItem key={item.href} value={`page ${g.label} ${item.label}`} onSelect={() => go(item.href)}>
                  <Icon className="mr-2 h-4 w-4 text-muted-foreground" />
                  <span>{item.label}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        ))}

        {assets.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading={`Assets (${assets.length})`}>
              {assets.map((a) => {
                const Icon = assetIcon(a);
                const hint = [a.fleetTag, a.plate, a.identifier, a.brand, a.model].filter(Boolean).join(" · ");
                const search = [a.name, a.fleetTag, a.plate, a.identifier, a.brand, a.model, a.assignedCrewName, a.departmentName, a.customCategoryLabel]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <CommandItem key={`${a.kind}-${a.id}`} value={`asset ${search}`} onSelect={() => go(`/assets/${a.slug}`)}>
                    <Icon className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {a.fleetTag && (
                          <span className="rounded bg-primary/10 px-1 font-mono text-[10px] font-semibold text-primary">{a.fleetTag}</span>
                        )}
                        <span className="truncate">{a.name}</span>
                      </div>
                      {hint && <div className="truncate font-mono text-[11px] text-muted-foreground">{hint}</div>}
                    </div>
                    <span
                      className={cn(
                        "ml-2 shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                        a.status === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-900"
                          : a.status === "IN_SHOP"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-rose-100 text-rose-900",
                      )}
                    >
                      {a.status === "RETIRED" ? "Out" : a.status === "IN_SHOP" ? "Shop" : "Active"}
                    </span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </>
        )}
      </CommandList>
      <div className="flex items-center justify-between border-t px-3 py-1.5 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <CornerDownLeft className="h-3 w-3" /> open
        </span>
        <span>
          <kbd className="rounded border bg-muted px-1 font-mono">↑↓</kbd> navigate ·{" "}
          <kbd className="rounded border bg-muted px-1 font-mono">esc</kbd> close
        </span>
      </div>
    </CommandDialog>
  );
}

/** Header trigger. Shows the shortcut hint on desktop, icon-only on phones. */
export function SearchButton({ onClick }: { onClick: () => void }) {
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onClick}
        className="hidden h-9 w-56 items-center justify-between gap-2 border-border/60 bg-background/60 px-3 text-muted-foreground shadow-none hover:bg-accent/40 hover:text-foreground md:inline-flex"
        aria-label="Search"
        data-testid="global-search"
      >
        <span className="flex items-center gap-2 text-sm">
          <Search className="h-4 w-4" /> Search…
        </span>
        <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px]">{isMac ? "⌘" : "Ctrl"} K</kbd>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onClick}
        className="md:hidden"
        aria-label="Search"
        data-testid="global-search-mobile"
      >
        <Search className="h-5 w-5" />
      </Button>
    </>
  );
}

/** ⌘K / Ctrl+K toggles the palette anywhere in the app. */
export function useCommandPaletteShortcut(setOpen: (fn: (v: boolean) => boolean) => void) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);
}
