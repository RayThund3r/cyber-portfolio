// src/server/artDemo.ts — sample pieces shown on /art until the owner adds real work in Admin → Build → Art.
// They are drawn here (no files, no storage) and disappear by themselves as soon as the first real piece is saved.
import type { ArtItem } from './art';
import { nightMarketArt, hillsArt } from '@/lib/art/scenes';
import { harborLogoSheet, brandBoard, barberLogo } from '@/lib/art/brand';
import { spiceTinArt, launchPostArt } from '@/lib/art/product';
import { payAppArt, dashboardArt } from '@/lib/art/ui';
import { flyerArt, albumArt, bookArt, storyArt, ticketArt } from '@/lib/art/print';

interface Demo { id: string; title: string; category: string; description: string; tools: string[]; year: string; w: number; h: number; color: string; tone: string; featured: boolean; art: (w: number, h: number) => string }
const DEMOS: Demo[] = [
  { id: 'demo-poster', title: 'Night Market Poster', category: 'Posters', description: 'A bold event poster: one big shape, strong type and a clear call to action. Replace this with your own poster.', tools: ['Photoshop', 'Illustrator'], year: '2025', w: 800, h: 1100, color: '#ff5d73', tone: '#4a1d2b', featured: true,
    art: (w, h) => nightMarketArt(w, h) },
  { id: 'demo-logo', title: 'Harbor Coffee Logo', category: 'Logos', description: 'A simple mark that still reads at the size of a thumbnail. Replace this with a logo you designed.', tools: ['Illustrator'], year: '2025', w: 900, h: 700, color: '#2dd4bf', tone: '#0b2e2b', featured: true,
    art: (w, h) => harborLogoSheet(w, h) },
  { id: 'demo-brand', title: 'Brand Identity Board', category: 'Branding', description: 'Colours, type and a mark shown together so a client sees the whole brand at once. Replace this with a brand you built.', tools: ['Illustrator', 'Figma'], year: '2024', w: 900, h: 900, color: '#a78bfa', tone: '#1e1b3a', featured: true,
    art: (w, h) => brandBoard(w, h) },
  { id: 'demo-social', title: 'Launch Day Social Post', category: 'Social media', description: 'A square-friendly post with one message and a strong focal point. Replace this with your own post design.', tools: ['Photoshop'], year: '2025', w: 900, h: 1125, color: '#f472b6', tone: '#3b0a2a', featured: false,
    art: (w, h) => launchPostArt(w, h) },
  { id: 'demo-packaging', title: 'Spice Tin Packaging', category: 'Packaging', description: 'Label artwork that stands out on a shelf and is easy to read in a second. Replace this with a packaging design.', tools: ['Illustrator', 'Photoshop'], year: '2024', w: 1000, h: 700, color: '#fb923c', tone: '#3a1a05', featured: true,
    art: (w, h) => spiceTinArt(w, h) },
  { id: 'demo-ui', title: 'Pay App Screen', category: 'UI design', description: 'A mobile screen with clear hierarchy: one number, two actions. Replace this with a screen you designed.', tools: ['Figma'], year: '2025', w: 700, h: 1000, color: '#34d399', tone: '#052e22', featured: false,
    art: (w, h) => payAppArt(w, h) },
  { id: 'demo-illustration', title: 'Hills at Dusk', category: 'Illustration', description: 'A flat-colour scene built from simple shapes and a limited palette. Replace this with your own illustration.', tools: ['Illustrator'], year: '2023', w: 1000, h: 700, color: '#818cf8', tone: '#1b1a4b', featured: false,
    art: (w, h) => hillsArt(w, h) },
  { id: 'demo-flyer', title: 'Grand Opening Flyer', category: 'Posters', description: 'A print flyer with a clear offer and a place to be. Replace this with a flyer you made.', tools: ['Photoshop', 'Illustrator'], year: '2024', w: 800, h: 1100, color: '#facc15', tone: '#2b2305', featured: false,
    art: (w, h) => flyerArt(w, h) },
  { id: 'demo-album', title: 'Sound Waves Album Cover', category: 'Illustration', description: 'A square cover that stays readable as a tiny streaming thumbnail. Replace this with your own cover art.', tools: ['Illustrator', 'Photoshop'], year: '2025', w: 900, h: 900, color: '#22d3ee', tone: '#06202b', featured: true,
    art: (w, h) => albumArt(w, h) },
  { id: 'demo-barber', title: 'Fade and Co. Barbershop Logo', category: 'Logos', description: 'A badge logo that works as a sign, a stamp and a profile picture. Replace this with a logo from your portfolio.', tools: ['Illustrator'], year: '2025', w: 900, h: 900, color: '#f43f5e', tone: '#220a10', featured: false,
    art: (w, h) => barberLogo(w, h) },
  { id: 'demo-book', title: 'The Lake Road Book Cover', category: 'Other', description: 'A cover with one strong image and a title that can be read across a room. Replace this with a cover you designed.', tools: ['Photoshop', 'InDesign'], year: '2024', w: 800, h: 1200, color: '#38bdf8', tone: '#071c2c', featured: true,
    art: (w, h) => bookArt(w, h) },
  { id: 'demo-story', title: 'Flash Sale Story', category: 'Social media', description: 'A tall story format with the offer at the top where thumbs do not cover it. Replace this with a story design.', tools: ['Photoshop', 'Figma'], year: '2025', w: 800, h: 1400, color: '#fb7185', tone: '#2a0a12', featured: false,
    art: (w, h) => storyArt(w, h) },
  { id: 'demo-ticket', title: 'Festival Ticket', category: 'Branding', description: 'A ticket that feels like part of the event, with the key details readable at a glance. Replace this with your own print piece.', tools: ['Illustrator'], year: '2024', w: 1000, h: 500, color: '#c084fc', tone: '#1a0b2e', featured: false,
    art: (w, h) => ticketArt(w, h) },
  { id: 'demo-dashboard', title: 'Sales Dashboard', category: 'UI design', description: 'A dashboard that puts the one number that matters first. Replace this with an interface you designed.', tools: ['Figma'], year: '2025', w: 1000, h: 700, color: '#60a5fa', tone: '#0b1730', featured: false,
    art: (w, h) => dashboardArt(w, h) },
];

export const DEMO_IDS = new Set(DEMOS.map((d) => d.id));
export const demoItems = (): ArtItem[] => DEMOS.map((d) => ({ id: d.id, title: d.title, category: d.category, description: d.description, tools: d.tools, year: d.year, featured: d.featured, w: d.w, h: d.h, v: 1, color: d.color, tone: d.tone }));
export const demoSvg = (id: string): string | null => { const d = DEMOS.find((x) => x.id === id); return d ? d.art(d.w, d.h) : null; };
