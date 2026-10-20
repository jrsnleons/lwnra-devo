import { Hanken_Grotesk, Literata } from "next/font/google";

// The admin's own type: Hanken Grotesk for the interface, Literata wherever a
// devotional's words appear. Only admin layouts load these, so the public
// pages never pay for them.
export const adminSans = Hanken_Grotesk({
  variable: "--font-admin-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const adminSerif = Literata({
  variable: "--font-admin-serif",
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  display: "swap",
});

export const adminFontVars = `${adminSans.variable} ${adminSerif.variable}`;
