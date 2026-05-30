"use client";

import { useState } from "react";
import {
  ShieldCheck,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ServerOff,
} from "lucide-react";
import { toast } from "sonner";

import type { KeyMeta } from "@/lib/key-crypto";
import type { ValidationState } from "@/lib/useApiKey";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const ASSURANCES = [
  {
    icon: Lock,
    title: "Encrypted in your browser",
    body: "Your key is encrypted with AES-256-GCM. The encryption key lives in your browser's IndexedDB and is non-extractable — scripts can use it but can never read it out.",
  },
  {
    icon: ServerOff,
    title: "Never stored on our servers",
    body: "Each request uses your key in memory for that one call, then discards it. We never write it to a database, disk, or log.",
  },
  {
    icon: ShieldCheck,
    title: "Sent only over HTTPS",
    body: "The key travels to Anthropic over an encrypted TLS connection. 'Forget key' wipes the ciphertext and its encryption key for good.",
  },
];

export function ApiKeyDialog({
  open,
  onOpenChange,
  meta,
  serverKeyAvailable,
  onSave,
  onClear,
  validate,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  meta: KeyMeta | null;
  serverKeyAvailable: boolean;
  onSave: (plain: string) => Promise<unknown>;
  onClear: () => Promise<void>;
  validate: (plain: string) => Promise<ValidationState>;
}) {
  const [value, setValue] = useState("");
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset transient field state on every close (covers the X button, overlay
  // click, Esc, and our own programmatic close after a successful save).
  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setValue("");
      setReveal(false);
      setError(null);
      setBusy(false);
    }
    onOpenChange(next);
  };

  const submit = async () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);

    const result: ValidationState = await validate(trimmed);
    if (result.status === "invalid") {
      setError(result.error);
      setBusy(false);
      return;
    }

    try {
      await onSave(trimmed);
      toast.success("Key validated and encrypted in your browser.");
      handleOpenChange(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const forget = async () => {
    await onClear();
    toast.success("Key forgotten. Ciphertext and encryption key wiped.");
    setValue("");
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-md bg-primary/10 text-primary">
              <KeyRound className="size-4" />
            </span>
            <DialogTitle>Your Anthropic API key</DialogTitle>
          </div>
          <DialogDescription>
            Bring your own key to run the showdown. Here&apos;s exactly what
            happens to it.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          {ASSURANCES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex gap-3">
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-400">
                <Icon className="size-3.5" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-medium leading-none">{title}</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {body}
                </p>
              </div>
            </div>
          ))}
        </div>

        <Separator />

        {meta ? (
          <div className="flex items-center justify-between rounded-lg border bg-secondary/40 px-3 py-2.5">
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="size-4 text-emerald-400" />
              <span className="font-mono">sk-ant-…{meta.last4}</span>
              <span className="text-xs text-muted-foreground">
                saved {new Date(meta.savedAt).toLocaleDateString()}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={forget}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
              Forget
            </Button>
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          <Label htmlFor="api-key">
            {meta ? "Replace key" : "Paste your key"}
          </Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                id="api-key"
                type={reveal ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                placeholder="sk-ant-…"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !busy) submit();
                }}
                className="pr-9 font-mono"
                aria-invalid={!!error}
              />
              <button
                type="button"
                onClick={() => setReveal((r) => !r)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                tabIndex={-1}
                aria-label={reveal ? "Hide key" : "Show key"}
              >
                {reveal ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
            <Button onClick={submit} disabled={busy || !value.trim()}>
              {busy ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Checking
                </>
              ) : (
                "Validate & save"
              )}
            </Button>
          </div>

          {error ? (
            <p className="flex items-center gap-1.5 text-xs text-destructive">
              <AlertCircle className="size-3.5 shrink-0" />
              {error}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              We verify the key against Anthropic&apos;s model list (a free
              call) before saving.
            </p>
          )}

          {serverKeyAvailable && !meta ? (
            <p className="text-xs text-muted-foreground">
              A server key is configured, so you can also run without entering
              one.
            </p>
          ) : null}

          <a
            href="https://console.anthropic.com/settings/keys"
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex w-fit items-center gap-1 text-xs text-primary hover:underline"
          >
            Get an API key from the Anthropic Console
            <ExternalLink className="size-3" />
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}
