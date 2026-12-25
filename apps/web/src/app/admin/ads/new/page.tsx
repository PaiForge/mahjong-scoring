import { notFound } from "next/navigation";

import { requireAdminPage } from "@/app/admin/_lib/auth";
import { isAdSlot } from "@/lib/ads/registry";

import { AdCreativeForm } from "../_components/ad-creative-form";

interface Props {
  searchParams: Promise<{ slot?: string }>;
}

export default async function NewAdCreativePage({ searchParams }: Props) {
  await requireAdminPage();

  const { slot } = await searchParams;
  if (slot === undefined || !isAdSlot(slot)) notFound();

  return (
    <div className="space-y-6">
      <AdCreativeForm mode="create" slot={slot} />
    </div>
  );
}
