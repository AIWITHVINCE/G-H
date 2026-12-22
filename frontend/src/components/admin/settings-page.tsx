"use client";

import { AdminPageHeading } from "@/components/admin/admin-page-heading";
import { SettingsForm } from "@/components/admin/settings-form";
import { Button } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/state-message";
import { useApiResource } from "@/lib/use-api-resource";
import type { AdminSettings } from "@/types/api";

export function SettingsPage() {
  const { data, error, errorStatus, isLoading, retry } =
    useApiResource<AdminSettings>("/admin/settings");
  const settingsNotCreated = errorStatus === 404;

  return (
    <div className="admin-page">
      <AdminPageHeading
        description="Set the price and delivery fee for future orders, and choose whether the store is open."
        eyebrow="Admin"
        title="Settings"
      />
      {isLoading ? (
        <StateMessage
          description="Getting current store settings."
          state="loading"
          title="Loading settings"
        />
      ) : null}
      {error && !settingsNotCreated ? (
        <div className="stack">
          <StateMessage description={error} state="error" title="Settings unavailable" />
          <Button onClick={retry} variant="secondary">
            Try again
          </Button>
        </div>
      ) : null}
      {settingsNotCreated ? (
        <StateMessage
          description="Set the prices before opening the store to customers."
          state="empty"
          title="Store settings need to be configured"
        />
      ) : null}
      {!isLoading && (!error || settingsNotCreated) ? (
        <SettingsForm key={data ? "configured" : "new"} settings={data} />
      ) : null}
    </div>
  );
}
