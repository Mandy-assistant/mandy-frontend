"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { PwaProvider } from "@/components/pwa/pwa";
import { Toaster } from "@/components/ui/sonner";

export const Providers = ({ children }: { children: ReactNode }) => (
  <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
    {children}
    <Toaster position="top-center" />
    <PwaProvider />
  </ThemeProvider>
);
