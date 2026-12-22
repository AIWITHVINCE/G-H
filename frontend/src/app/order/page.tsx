import type { Metadata } from "next";

import { OrderFlow } from "@/components/customer/order-flow";
import { SiteHeader } from "@/components/shared/site-header";

export const metadata: Metadata = {
  title: "Place an order",
  description: "Order water for pick-up or delivery.",
};

export default function OrderPage() {
  return (
    <>
      <SiteHeader />
      <main className="page-shell">
        <OrderFlow />
      </main>
    </>
  );
}
