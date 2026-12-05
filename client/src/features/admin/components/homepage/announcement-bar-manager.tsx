
"use client";

import {
  ArrowDown,
  ArrowUp,
  Plus,
  Trash2,
} from "lucide-react";
import {
  useRef,
  useState,
} from "react";

import {
  isSafeLink,
  LINK_RULE_MESSAGE,
  type AdminSettings,
  type CustomAnnouncement,
} from "@clothing-store/shared";

import {
  Card,
  Toggle,
  useToast,
} from "@/components/admin/ui";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { refreshShop } from "../../lib/refresh-shop";
import { updateAdminSettings } from "../../services/admin-settings";

type Props = {
  settings: AdminSettings;
  onSettingsChange: (settings: AdminSettings) => void;
};

type SaveStatus = "idle" | "saving" | "saved" | "error";

function createAnnouncement(): CustomAnnouncement {
  return {
    id: `announcement-${crypto.randomUUID()}`,
    text: "New announcement",
    enabled: false,
  };
}

function normalizeAnnouncements(
  announcements: CustomAnnouncement[],
): CustomAnnouncement[] {
  return announcements.map((announcement) => ({
    ...announcement,
    text: announcement.text.trim(),
    href: announcement.href?.trim() || undefined,
  }));
}

export function AnnouncementBarManager({
  settings,
  onSettingsChange,
}: Props) {
  const toast = useToast();

  const [announcements, setAnnouncements] = useState<
    CustomAnnouncement[]
  >(settings.announcements ?? []);

  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  // The list starts from the loaded settings and is the one to follow from then on: it isn't
  // replaced by what a save returns, so typing during a save isn't lost. A reload or a switch of
  // tabs mounts this again, from the latest settings.
  const announcementsRef = useRef(announcements);
  const saveVersionRef = useRef(0);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  function updateLocal(next: CustomAnnouncement[]) {
    announcementsRef.current = next;
    setAnnouncements(next);
  }

  function save(next: CustomAnnouncement[]) {
    const normalized = normalizeAnnouncements(next);

    if (
      normalized.some(
        (announcement) => !announcement.text,
      )
    ) {
      setStatus("error");
      setError("Every announcement must have a message.");
      return;
    }

    if (
      normalized.some(
        (announcement) => announcement.text.length > 300,
      )
    ) {
      setStatus("error");
      setError("Announcement messages cannot exceed 300 characters.");
      return;
    }

    if (
      normalized.some(
        (announcement) => announcement.href && !isSafeLink(announcement.href),
      )
    ) {
      setStatus("error");
      setError(`Check the announcement links. ${LINK_RULE_MESSAGE}.`);
      return;
    }

    const version = ++saveVersionRef.current;

    setStatus("saving");
    setError(null);

    saveQueueRef.current = saveQueueRef.current.then(async () => {
      try {
        const updated = await updateAdminSettings({
          announcements: normalized,
        });

        if (version !== saveVersionRef.current) return;

        onSettingsChange(updated);

        await refreshShop("store");

        if (version !== saveVersionRef.current) return;

        setStatus("saved");
        toast("Announcement bar saved");
      } catch (err) {
        if (version !== saveVersionRef.current) return;

        setStatus("error");
        setError(
          err instanceof Error
            ? err.message
            : "Couldn't save announcements.",
        );
      }
    });
  }

  function updateAnnouncement(
    index: number,
    changes: Partial<CustomAnnouncement>,
  ) {
    const next = announcementsRef.current.map((item, i) =>
      i === index ? { ...item, ...changes } : item,
    );

    updateLocal(next);
  }

  function addAnnouncement() {
    const current = announcementsRef.current;

    if (current.length >= 20) return;

    const next = [...current, createAnnouncement()];

    updateLocal(next);
    save(next);
  }

  function deleteAnnouncement(index: number) {
    const next = announcementsRef.current.filter(
      (_, i) => i !== index,
    );

    updateLocal(next);
    save(next);
  }

  function moveAnnouncement(index: number, direction: -1 | 1) {
    const current = announcementsRef.current;
    const target = index + direction;

    if (target < 0 || target >= current.length) return;

    const next = [...current];

    [next[index], next[target]] = [
      next[target],
      next[index],
    ];

    updateLocal(next);
    save(next);
  }

  function toggleAnnouncement(index: number, enabled: boolean) {
    const next = announcementsRef.current.map((item, i) =>
      i === index ? { ...item, enabled } : item,
    );

    updateLocal(next);
    save(next);
  }

  function saveText() {
    save(announcementsRef.current);
  }

  return (
    <div className="grid max-w-4xl gap-6">
      <Card
        title="Announcement bar"
        description="Manage custom messages displayed above your storefront header. Automatic delivery and payment announcements remain separate."
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">
              Custom announcements ({announcements.length}/20)
            </p>

            <p className="mt-1 text-xs text-muted-foreground">
              Enabled messages appear in the announcement bar.
            </p>
          </div>

          <Button
            size="sm"
            onClick={addAnnouncement}
            disabled={announcements.length >= 20}
          >
            <Plus className="mr-2 size-4" />
            Add announcement
          </Button>
        </div>

        {announcements.length === 0 ? (
          <div className="rounded-sm border border-dashed border-border px-5 py-10 text-center">
            <p className="text-sm font-semibold">
              No custom announcements yet
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Add a message to promote offers, new arrivals or store updates.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {announcements.map((announcement, index) => (
              <div
                key={announcement.id}
                className="grid gap-4 rounded-sm border border-border p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">
                      Announcement {index + 1}
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {announcement.enabled
                        ? "Visible on storefront"
                        : "Disabled draft"}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="Move announcement up"
                      disabled={index === 0}
                      onClick={() => moveAnnouncement(index, -1)}
                    >
                      <ArrowUp className="size-4" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="Move announcement down"
                      disabled={index === announcements.length - 1}
                      onClick={() => moveAnnouncement(index, 1)}
                    >
                      <ArrowDown className="size-4" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-danger"
                      aria-label="Delete announcement"
                      onClick={() => deleteAnnouncement(index)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>

                <Input
                  label="Message"
                  value={announcement.text}
                  maxLength={300}
                  placeholder="Example: New collection just arrived!"
                  onChange={(event) =>
                    updateAnnouncement(index, {
                      text: event.target.value,
                    })
                  }
                  onBlur={saveText}
                />

                <Input
                  label="Link (optional)"
                  type="url"
                  value={announcement.href ?? ""}
                  placeholder="https://yourstore.com/collections/new-arrivals"
                  onChange={(event) =>
                    updateAnnouncement(index, {
                      href: event.target.value,
                    })
                  }
                  onBlur={saveText}
                />

                <div className="flex items-center justify-between border-t border-border pt-3">
                  <Toggle
                    label="Show announcement"
                    checked={announcement.enabled}
                    onChange={(enabled) =>
                      toggleAnnouncement(index, enabled)
                    }
                  />

                  <span className="text-xs text-muted-foreground">
                    {announcement.enabled ? "Visible" : "Hidden"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground" role="status">
            {status === "saving" && "Saving changes..."}
            {status === "saved" && "Changes saved."}
            {status === "error" && "Save failed."}
            {status === "idle" &&
              "Changes are saved when you finish editing."}
          </p>

          {status === "error" && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => save(announcementsRef.current)}
            >
              Retry
            </Button>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
      </Card>
    </div>
  );
}
