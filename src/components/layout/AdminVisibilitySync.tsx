'use client';
// Passes the owner's "Hide the admin button" choice to the terminal and the chat commands (the menu and footer read it directly).
import { useEffect } from 'react';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { setHideAdmin } from '@/lib/adminVisibility';

export default function AdminVisibilitySync() {
  const { features } = useSiteSettings();
  useEffect(() => { setHideAdmin(!!features.hideAdmin); }, [features.hideAdmin]);
  return null;
}
