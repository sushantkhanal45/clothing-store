import type { ComponentType, SVGProps } from "react";
import { FacebookIcon, InstagramIcon, TikTokIcon, YouTubeIcon } from "@/components/icons/brand-icons";
import type { SocialChannels } from "../models/store.model";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;
export type SocialProfile = { key: string; label: string; href: string; Icon: Icon };

// Same networks and order as the admin's Social links form (SOCIAL_NETWORKS in @clothing-store/shared).
const NETWORKS: { key: keyof SocialChannels; label: string; Icon: Icon }[] = [
  { key: "instagram", label: "Instagram", Icon: InstagramIcon },
  { key: "facebook", label: "Facebook", Icon: FacebookIcon },
  { key: "tiktok", label: "TikTok", Icon: TikTokIcon },
  { key: "youtube", label: "YouTube", Icon: YouTubeIcon },
];

/** The store's social pages that have a link, in display order (WhatsApp is shown separately as a chat button). */
export function socialProfiles(social: SocialChannels): SocialProfile[] {
  return NETWORKS.flatMap(({ key, label, Icon }) => {
    const href = social[key];
    return href ? [{ key, label, href, Icon }] : [];
  });
}
