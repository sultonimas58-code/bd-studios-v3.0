export interface Preset {
  id: string;
  label: string;
  platform: string; // short platform label shown under the ratio visual
  width: number;
  height: number;
}

export const PRESETS: Preset[] = [
  { id: "sd-480p",             label: "480p",      platform: "854 × 480 · SD",             width: 854,   height: 480  },
  { id: "hd-720p",             label: "720p",      platform: "1280 × 720 · HD",            width: 1280,  height: 720  },
  { id: "fullhd-1080p",        label: "1080p",     platform: "1920 × 1080 · Full HD",      width: 1920,  height: 1080 },
  { id: "qhd-2k",              label: "2K",        platform: "2560 × 1440 · QHD",         width: 2560,  height: 1440 },
  { id: "uhd-4k",              label: "4K",        platform: "3840 × 2160 · UHD",         width: 3840,  height: 2160 },
  { id: "vertical-9-16",       label: "9 : 16",    platform: "Reels · TikTok · Shorts",     width: 1080,  height: 1920 },
  { id: "instagram-4-5",      label: "4 : 5",     platform: "Instagram Feed",            width: 1080,  height: 1350 },
  { id: "square-1-1",         label: "1 : 1",     platform: "Square",                    width: 1080,  height: 1080 },
  { id: "landscape-16-9",     label: "16 : 9",    platform: "YouTube · Landscape",       width: 1920,  height: 1080 },
  { id: "twitter-hd",         label: "16 : 9",    platform: "Twitter / X",               width: 1280,  height: 720  },
  { id: "ultrawide-21-9",     label: "21 : 9",    platform: "Ultrawide",                 width: 2560,  height: 1080 },
  { id: "instagram-panoramic",label: "47 : 10",   platform: "IG Panoramic",              width: 5120,  height: 1080 },
  { id: "portrait-3-4",       label: "3 : 4",     platform: "Portrait",                  width: 1080,  height: 1440 },
  { id: "cinema-scope",       label: "2.39 : 1",  platform: "Anamorphic Cinema",         width: 2048,  height: 858  },
  { id: "dci-2k",             label: "17 : 9",    platform: "DCI 2K",                    width: 2048,  height: 1080 },
  { id: "custom",             label: "Custom",    platform: "Set your own",              width: 1920,  height: 1080 },
];

/** Returns the preset matching the given ID, or undefined if no match is found. */
export function getPresetById(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}
