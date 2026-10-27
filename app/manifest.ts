import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'LWNRA Devotionals',
    short_name: 'LWNRA Devo',
    description: 'Daily reflection and devotionals from Living Word NRA',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    // Matches the light reading page, so the title bar and splash screen
    // blend into the page instead of showing a dark band.
    background_color: '#fbfaf7',
    theme_color: '#fbfaf7',
    categories: ['books', 'lifestyle', 'education'],
    lang: 'en-PH',
    shortcuts: [
      { name: 'Today’s devotional', short_name: 'Today', url: '/', icons: [{ src: '/icons/icon-96.png', sizes: '96x96', type: 'image/png' }] },
      { name: 'All devotionals', short_name: 'All', url: '/archive', icons: [{ src: '/icons/icon-96.png', sizes: '96x96', type: 'image/png' }] },
      { name: 'Saved devotionals', short_name: 'Saved', url: '/archive?tab=saved', icons: [{ src: '/icons/icon-96.png', sizes: '96x96', type: 'image/png' }] },
    ],
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any"
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/icons/icon-384.png",
        sizes: "384x384",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/icons/icon-152.png",
        sizes: "152x152",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/icons/icon-128.png",
        sizes: "128x128",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/icons/icon-96.png",
        sizes: "96x96",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/icons/icon-48.png",
        sizes: "48x48",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable"
      },
      {
        src: "/icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable"
      },
      {
        // Android 13+ themed icons recolour this single-colour glyph.
        src: "/icons/icon-monochrome-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "monochrome"
      }
    ],
    // Shown in the install sheet on Android and desktop Chrome.
    screenshots: [
      { src: '/screenshots/reader-phone.png', sizes: '780x1688', type: 'image/png', form_factor: 'narrow', label: 'Today’s devotional' },
      { src: '/screenshots/reader-phone-dark.png', sizes: '780x1688', type: 'image/png', form_factor: 'narrow', label: 'A dark page for evening reading' },
      { src: '/screenshots/archive-phone.png', sizes: '780x1688', type: 'image/png', form_factor: 'narrow', label: 'Every past devotional' },
      { src: '/screenshots/reader-wide.png', sizes: '1280x800', type: 'image/png', form_factor: 'wide', label: 'Today’s devotional' },
    ],
  }
}
