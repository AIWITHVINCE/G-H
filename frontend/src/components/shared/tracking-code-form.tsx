"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

const trackingCodeSchema = z.string().regex(
  /^WRS-[A-Z0-9]{12}$/,
  "Enter the full tracking code shown after you place your order.",
);

interface TrackingCodeFormValues {
  tracking_code: string;
}

export function TrackingCodeForm() {
  const router = useRouter();
  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<TrackingCodeFormValues>({
    defaultValues: { tracking_code: "" },
    mode: "onBlur",
  });

  const trackingCodeField = register("tracking_code", {
    validate: (value) => {
      const result = trackingCodeSchema.safeParse(value.trim().toUpperCase());
      return result.success || result.error.issues[0]?.message || "Enter a valid code.";
    },
  });

  const onSubmit = handleSubmit(({ tracking_code }) => {
    router.push(`/track/${encodeURIComponent(tracking_code.trim().toUpperCase())}`);
  });

  return (
    <form className="tracking-lookup" onSubmit={onSubmit} noValidate>
      <TextField
        autoComplete="off"
        error={errors.tracking_code?.message}
        label="Tracking code"
        maxLength={16}
        placeholder="WRS-ABCD2345EFGH"
        required
        {...trackingCodeField}
      />
      <Button type="submit">Track order</Button>
    </form>
  );
}
