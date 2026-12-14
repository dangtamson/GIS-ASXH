import type { Metadata } from 'next';
import "@/app/fonts.css";
import "@/app/globals.css";
import "flatpickr/dist/flatpickr.css";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import { SidebarProvider } from '@/context/SidebarContext';
import { ThemeProvider } from '@/context/ThemeContext';
import SessionExpiredHandler from '@/components/auth/SessionExpiredHandler';
import AppReadyBoundary from '@/components/app/AppReadyBoundary';
import AppProvider from "@/app/AppProvider";
import DynamicFavicon from "@/layout/DynamicFavicon";
import React from "react";
import { AppInit } from "@/layout/AppInit";


export const metadata: Metadata = {
  title: {
    default: 'Bản đồ An sinh Xã hội số | Ủy ban MTTQ Việt Nam TP. Cần Thơ',
    template: "%s | Bản đồ An sinh Xã hội số — Ủy ban MTTQ Việt Nam TP. Cần Thơ",
  },
  description: 'Hệ thống Bản đồ An sinh Xã hội số — Ủy ban Mặt trận Tổ quốc Việt Nam Thành phố Cần Thơ',
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/images/logo/mttq-logo.png", type: "image/png" }],
    shortcut: ["/images/logo/mttq-logo.png"],
  },
}


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="font-be-vietnam-pro dark:bg-gray-900">
        <AppInit />

        <AppProvider>
          <AppReadyBoundary>
            <ThemeProvider>
              <SidebarProvider>
                {children}
                <SessionExpiredHandler />
              </SidebarProvider>
            </ThemeProvider>
          </AppReadyBoundary>
        </AppProvider>
        <DynamicFavicon />
      </body>
    </html>
  );
}
