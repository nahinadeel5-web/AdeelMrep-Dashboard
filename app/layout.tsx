import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Adeel | Insight Workspace",
  description: "Turn Excel workbooks into interactive business dashboards."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}