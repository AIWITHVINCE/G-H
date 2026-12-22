import { Suspense } from "react";
import type { Metadata } from "next";

import { SiteHeader } from "@/components/shared/site-header";
import { TrackingView } from "@/components/customer/tracking-view";
import { StateMessage } from "@/components/ui/state-message";

export const metadata: Metadata = {
  title: "Track an order",
  description: "Check the latest status of a water refilling station order.",
};

export default function TrackingPage({
  params,
}: PageProps<"/track/[tracking_code]">) {
  return (
    <>
      <SiteHeader />
      <main className="page-shell">
        <Suspense
          fallback={
            <StateMessage
              description="Getting the tracking code from this link."
              state="loading"
              title="Loading order details"
            />
          }
        >
          {params.then(({ tracking_code }) => (
            <TrackingView trackingCode={tracking_code} />
          ))}
        </Suspense>
      </main>
    </>
  );
}
