"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { TrackingCodeForm } from "@/components/shared/tracking-code-form";
import { SiteHeader } from "@/components/shared/site-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StateMessage } from "@/components/ui/state-message";
import { apiGet } from "@/lib/api-client";
import { formatPhp } from "@/lib/formatters";
import { getRememberedTrackingCodes } from "@/lib/tracking-storage";
import type { StoreSettings } from "@/types/api";

export function StoreOverview() {
  const [store, setStore] = useState<StoreSettings | null>(null);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [loadingStore, setLoadingStore] = useState(true);
  const [refreshCount, setRefreshCount] = useState(0);
  const [trackingCodes, setTrackingCodes] = useState<string[]>([]);
  const [trackingCodesError, setTrackingCodesError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    apiGet<StoreSettings>("/store", { signal: controller.signal })
      .then(setStore)
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setStore(null);
        setStoreError(
          error instanceof Error ? error.message : "Store information could not be loaded.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingStore(false);
        }
      });

    return () => controller.abort();
  }, [refreshCount]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(getRememberedTrackingCodes)
      .then((codes) => {
        if (active) {
          setTrackingCodes(codes);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setTrackingCodesError(
            error instanceof Error
              ? error.message
              : "Saved tracking codes could not be read on this device.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  function retryStoreRequest() {
    setLoadingStore(true);
    setStoreError(null);
    setRefreshCount((count) => count + 1);
  }

  return (
    <div className="landing-page">
      <SiteHeader />
      <main>
        <section className="welcome" aria-labelledby="welcome-title">
          <Image
            alt="H&G Water Refilling Station storefront"
            className="welcome__image"
            fill
            loading="eager"
            sizes="100vw"
            src="/storefront-hero.png"
          />
          <div className="welcome__copy">
            <p className="eyebrow">Welcome to</p>
            <h1 id="welcome-title">
              H&amp;G <span className="welcome__accent">Water</span> Refilling Station
            </h1>
            <p className="welcome__description">
              Fresh water, simply ordered. Place an order without an account, then follow its
              progress with your tracking code.
            </p>
          </div>
        </section>

        <div className="page-shell">
          <div className="landing-grid">
            <section aria-labelledby="store-heading" className="landing-section">
              <h2 className="section-heading" id="store-heading">
                Order from the store
              </h2>
              {loadingStore ? (
                <StateMessage
                  description="Getting the current price and store hours."
                  state="loading"
                  title="Loading store information"
                />
              ) : null}
              {storeError ? (
                <div className="stack">
                  <StateMessage
                    description={storeError}
                    state="error"
                    title="Store information is unavailable"
                  />
                  <Button onClick={retryStoreRequest} variant="secondary">
                    Try again
                  </Button>
                </div>
              ) : null}
              {store ? (
                <Card className="store-card">
                  <dl className="store-prices">
                    <div className="price-row">
                      <dt>Price per container</dt>
                      <dd>{formatPhp(store.unit_price)}</dd>
                    </div>
                    <div className="price-row">
                      <dt>Delivery fee per gallon</dt>
                      <dd>{formatPhp(store.delivery_fee)}</dd>
                    </div>
                  </dl>
                  {store.is_open ? (
                    <>
                      <p className="store-status store-status--open">
                        The store is open for orders.
                      </p>
                      <Link className="button button--primary store-order-button" href="/order">
                        Order now
                      </Link>
                    </>
                  ) : (
                    <StateMessage
                      description="You can still track an order you already placed."
                      state="empty"
                      title="The store is currently closed."
                    />
                  )}
                </Card>
              ) : null}
            </section>

            <section aria-labelledby="tracking-heading" className="landing-section">
              <h2 className="section-heading" id="tracking-heading">
                Track an order
              </h2>
              <Card className="tracking-card">
                <p>Enter the tracking code you received after placing your order.</p>
                <TrackingCodeForm />
                {trackingCodesError ? (
                  <StateMessage
                    description={trackingCodesError}
                    state="error"
                    title="Saved codes are unavailable"
                  />
                ) : null}
                {trackingCodes.length > 0 ? (
                  <div className="saved-codes">
                    <h3>Recent tracking codes on this device</h3>
                    <ul>
                      {trackingCodes.map((trackingCode) => (
                        <li key={trackingCode}>
                          <Link href={`/track/${encodeURIComponent(trackingCode)}`}>
                            {trackingCode}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </Card>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
