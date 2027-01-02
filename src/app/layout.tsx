import type { Metadata } from "next";
import { Roboto, Roboto_Mono } from "next/font/google";
import "./globals.css";

import ThemeRegistry from "@/theme/ThemeRegistry";
import SWRProvider from "@/lib/SWRProvider";
import { AuthProvider } from "@/contexts/AuthContext";
import { SearchProvider } from "@/contexts/SearchContext";
import { SnackbarProvider } from "@/contexts/SnackbarContext";
import { CourseFilterProvider } from "@/contexts/CourseFilterContext";
import { Header, Footer, ProgressBar } from "@/components/layout";

const roboto = Roboto({
  weight: ["300", "400", "500", "700"],
  variable: "--font-roboto",
  subsets: ["latin"],
  display: "swap",
});

const robotoMono = Roboto_Mono({
  variable: "--font-roboto-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "CourseBench",
  description: "ShanghaiTech 课程评价平台 — To be the best bench.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body
        className={`${roboto.variable} ${robotoMono.variable} antialiased min-h-screen flex flex-col`}
      >
        <ThemeRegistry>
          <SWRProvider>
            <AuthProvider>
              <SearchProvider>
                <SnackbarProvider>
                  <CourseFilterProvider>
                    <ProgressBar />
                    <Header />
                    <main className="flex-1">{children}</main>
                    <Footer />
                  </CourseFilterProvider>
                </SnackbarProvider>
              </SearchProvider>
            </AuthProvider>
          </SWRProvider>
        </ThemeRegistry>
      </body>
    </html>
  );
}
