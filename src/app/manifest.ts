import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FrostShield',
    short_name: 'FrostShield',
    description: 'A personal cold forecast for people on oxaliplatin.',
    start_url: '/',
    display: 'standalone',
    background_color: '#EBF2F4',
    theme_color: '#0C2431',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
