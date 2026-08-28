"use client";

import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { ConnectHub } from "@/components/ConnectHub";

export default function ChannelsPage() {
  return (
    <DashboardLayout>
      <ModuleHeader
        path="/channels"
        title="Channel Connections"
        subtitle="Direct app connect — WhatsApp, Instagram, Facebook, YouTube, Meta Lead Ads, Website"
      />
      <ConnectHub variant="full" />
    </DashboardLayout>
  );
}
