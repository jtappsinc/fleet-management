import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetMe } from "@workspace/api-client-react";
import { Check, ChevronsUpDown, Star, X } from "lucide-react";
import {
  useSavedEntries,
  useSaveEntry,
  useDeleteSavedEntry,
  savedEntriesKey,
  type SavedEntryKind,
} from "@/lib/extra-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/**
 * A text field with a memory. Type anything, or open the list to pick
 * from names the team has saved (★) or used recently. The star button
 * next to the field saves the current text so it's one click next time;
 * saved names can be removed from inside the list. Works for any
 * `kind` the server knows ("performer", "vendor").
 *
 * The value is plain text in and out — callers don't need to know
 * whether it came from the saved list or was typed fresh.
 */
export function SavedEntryInput({
  kind,
  value,
  onChange,
  id,
  placeholder,
  className,
  "data-testid": testId,
}: {
  kind: SavedEntryKind;
  value: string;
  onChange: (next: string) => void;
  id?: string;
  placeholder?: string;
  className?: string;
  "data-testid"?: string;
}) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data } = useSavedEntries(kind);
  const { data: meData } = useGetMe();
  const canEdit = meData?.user?.permissions?.["fleet.maintenance"]?.canEdit ?? false;
  const save = useSaveEntry();
  const remove = useDeleteSavedEntry();

  const saved = data?.saved ?? [];
  const recent = data?.recent ?? [];
  const trimmed = value.trim();
  const savedMatch = useMemo(
    () => saved.find((s) => s.value.toLowerCase() === trimmed.toLowerCase()),
    [saved, trimmed],
  );
  const isSaved = !!savedMatch;
  const noun = kind === "performer" ? "name" : "vendor";

  function refresh() {
    queryClient.invalidateQueries({ queryKey: savedEntriesKey(kind) });
  }

  function toggleSave() {
    if (!trimmed) return;
    if (savedMatch) {
      remove.mutate(savedMatch.id, {
        onSuccess: () => {
          refresh();
          toast({ title: `Removed "${savedMatch.value}" from saved ${noun}s` });
        },
        onError: () => toast({ title: "Couldn't remove saved entry", variant: "destructive" }),
      });
    } else {
      save.mutate(
        { kind, value: trimmed },
        {
          onSuccess: () => {
            refresh();
            toast({ title: `Saved "${trimmed}" — it's in the list next time` });
          },
          onError: () => toast({ title: "Couldn't save entry", variant: "destructive" }),
        },
      );
    }
  }

  const hasOptions = saved.length > 0 || recent.length > 0;

  return (
    <div className={cn("flex items-stretch gap-1", className)}>
      <div className="relative min-w-0 flex-1">
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          maxLength={120}
          autoComplete="off"
          data-testid={testId}
          className="pr-8"
        />
        {/* The picker is always present so it reads as a dropdown; when
            nothing is saved yet it explains how to add the first entry. */}
        {(
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={`Pick a saved ${noun}`}
                aria-expanded={open}
                className="absolute right-1 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                data-testid={testId ? `${testId}-open` : undefined}
              >
                <ChevronsUpDown className="h-4 w-4" />
              </button>
            </PopoverTrigger>
            <PopoverContent
              className="w-[var(--radix-popover-trigger-width)] min-w-[260px] p-0"
              align="end"
              collisionPadding={8}
            >
              <Command
                filter={(itemValue, search) =>
                  itemValue.toLowerCase().includes(search.toLowerCase()) ? 1 : 0
                }
              >
                <CommandInput placeholder={`Search ${noun}s…`} />
                <CommandList className="max-h-64 overflow-y-auto overscroll-contain">
                  <CommandEmpty>
                    {hasOptions
                      ? "No matches — just type it in the field."
                      : `Nothing saved yet. Type a ${noun} in the field, then click the ★ to save it for next time.`}
                  </CommandEmpty>
                  {saved.length > 0 && (
                    <CommandGroup heading="Saved">
                      {saved.map((s) => {
                        const selected = s.value.toLowerCase() === trimmed.toLowerCase();
                        return (
                          <CommandItem
                            key={`saved-${s.id}`}
                            value={`saved ${s.value}`}
                            onSelect={() => {
                              onChange(s.value);
                              setOpen(false);
                            }}
                            className="group/item"
                          >
                            <Check className={cn("mr-2 h-4 w-4 shrink-0", selected ? "opacity-100" : "opacity-0")} />
                            <Star className="mr-1.5 h-3 w-3 shrink-0 fill-amber-400 text-amber-500" />
                            <span className="min-w-0 flex-1 truncate">{s.value}</span>
                            {canEdit && (
                              <button
                                type="button"
                                aria-label={`Remove ${s.value} from saved`}
                                title="Remove from saved"
                                className="ml-2 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground opacity-0 hover:bg-destructive/10 hover:text-destructive group-hover/item:opacity-100"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  remove.mutate(s.id, {
                                    onSuccess: refresh,
                                    onError: () =>
                                      toast({ title: "Couldn't remove saved entry", variant: "destructive" }),
                                  });
                                }}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </CommandItem>
                        );
                      })}
                    </CommandGroup>
                  )}
                  {recent.length > 0 && (
                    <CommandGroup heading="Recently used">
                      {recent.map((v) => {
                        const selected = v.toLowerCase() === trimmed.toLowerCase();
                        return (
                          <CommandItem
                            key={`recent-${v}`}
                            value={`recent ${v}`}
                            onSelect={() => {
                              onChange(v);
                              setOpen(false);
                            }}
                          >
                            <Check className={cn("mr-2 h-4 w-4 shrink-0", selected ? "opacity-100" : "opacity-0")} />
                            <span className="min-w-0 flex-1 truncate">{v}</span>
                          </CommandItem>
                        );
                      })}
                    </CommandGroup>
                  )}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        )}
      </div>
      {canEdit && (
        <Button
          type="button"
          variant={isSaved ? "secondary" : "outline"}
          size="icon"
          className="h-9 w-9 shrink-0"
          disabled={!trimmed || save.isPending || remove.isPending}
          onClick={toggleSave}
          aria-pressed={isSaved}
          aria-label={isSaved ? `Remove "${trimmed}" from saved ${noun}s` : `Save "${trimmed || "this"}" as a ${noun} for next time`}
          title={isSaved ? "Saved — click to remove from the list" : "Save this for next time"}
          data-testid={testId ? `${testId}-save` : undefined}
        >
          <Star className={cn("h-4 w-4", isSaved ? "fill-amber-400 text-amber-500" : "")} />
        </Button>
      )}
    </div>
  );
}
