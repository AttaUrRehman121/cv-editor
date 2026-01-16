export const ICONIFY_BASE = "https://api.iconify.design";
export const OPENMOJI_BASE = "https://openmoji.org/data/color/svg";

export const iconifyIcons = [
  { name: "Star", icon: "mdi:star", color: "#f59e0b", category: "shapes" },
  { name: "Heart", icon: "mdi:heart", color: "#ef4444", category: "shapes" },
  { name: "Sparkle", icon: "mdi:sparkles", color: "#8b5cf6", category: "graphics" },
  { name: "Check", icon: "mdi:check-circle", color: "#22c55e", category: "shapes" },
  { name: "Bolt", icon: "mdi:flash", color: "#f97316", category: "graphics" },
  { name: "Flower", icon: "mdi:flower", color: "#ec4899", category: "graphics" },
  { name: "Crown", icon: "mdi:crown", color: "#f59e0b", category: "graphics" },
  { name: "Rocket", icon: "mdi:rocket-launch", color: "#3b82f6", category: "graphics" },
  { name: "Arrow Right", icon: "mdi:arrow-right", color: "#6366f1", category: "shapes" },
  { name: "Circle", icon: "mdi:circle", color: "#10b981", category: "shapes" },
  { name: "Triangle", icon: "mdi:triangle", color: "#f59e0b", category: "shapes" },
  { name: "Square", icon: "mdi:square", color: "#3b82f6", category: "shapes" },
  { name: "Diamond", icon: "mdi:diamond", color: "#8b5cf6", category: "shapes" },
  { name: "Pentagon", icon: "mdi:pentagon", color: "#ec4899", category: "shapes" },
  { name: "Hexagon", icon: "mdi:hexagon", color: "#06b6d4", category: "shapes" },
  { name: "Music", icon: "mdi:music", color: "#f97316", category: "graphics" },
  { name: "Camera", icon: "mdi:camera", color: "#6366f1", category: "graphics" },
  { name: "Video", icon: "mdi:video", color: "#ef4444", category: "graphics" },
  { name: "Chart", icon: "mdi:chart-line", color: "#22c55e", category: "charts" },
  { name: "Pie Chart", icon: "mdi:chart-pie", color: "#8b5cf6", category: "charts" },
  { name: "Bar Chart", icon: "mdi:chart-bar", color: "#3b82f6", category: "charts" },
];

export const openMojiCodes = [
  { code: "1F600", name: "Grinning Face", category: "emoji" },
  { code: "1F44D", name: "Thumbs Up", category: "emoji" },
  { code: "1F525", name: "Fire", category: "emoji" },
  { code: "1F680", name: "Rocket", category: "emoji" },
  { code: "1F389", name: "Party Popper", category: "emoji" },
  { code: "1F60D", name: "Heart Eyes", category: "emoji" },
  { code: "1F4A1", name: "Light Bulb", category: "emoji" },
  { code: "2728", name: "Sparkles", category: "emoji" },
  { code: "1F496", name: "Sparkling Heart", category: "emoji" },
  { code: "1F4AF", name: "100", category: "emoji" },
  { code: "1F31F", name: "Star", category: "emoji" },
  { code: "1F4A5", name: "Collision", category: "emoji" },
  { code: "1F4A9", name: "Pile of Poo", category: "emoji" },
  { code: "1F3C6", name: "Trophy", category: "emoji" },
  { code: "1F947", name: "Gold Medal", category: "emoji" },
];

export const lottieAnimations = [
  {
    name: "Confetti",
    url: "https://assets10.lottiefiles.com/packages/lf20_j1adxtyb.json",
    category: "animations",
  },
  {
    name: "Success",
    url: "https://assets1.lottiefiles.com/packages/lf20_jbrw3hcz.json",
    category: "animations",
  },
  {
    name: "Loading",
    url: "https://assets5.lottiefiles.com/packages/lf20_usmfx6bp.json",
    category: "animations",
  },
  {
    name: "Rocket",
    url: "https://assets2.lottiefiles.com/packages/lf20_1pxqjqps.json",
    category: "animations",
  },
  {
    name: "Celebration",
    url: "https://assets5.lottiefiles.com/packages/lf20_jcikwtjq.json",
    category: "animations",
  },
  {
    name: "Checkmark",
    url: "https://assets1.lottiefiles.com/packages/lf20_jbrw3hcz.json",
    category: "animations",
  },
];

export function iconifySvgUrl(icon: string, color?: string) {
  const colorParam = color ? `?color=${encodeURIComponent(color)}` : "";
  return `${ICONIFY_BASE}/${icon}.svg${colorParam}`;
}

export function openMojiSvgUrl(code: string) {
  return `${OPENMOJI_BASE}/${code}.svg`;
}

// Filter helpers
export function filterIcons(query: string) {
  if (!query) return iconifyIcons;
  const lowerQuery = query.toLowerCase();
  return iconifyIcons.filter(
    (icon) =>
      icon.name.toLowerCase().includes(lowerQuery) ||
      icon.icon.toLowerCase().includes(lowerQuery)
  );
}

export function filterEmojis(query: string) {
  if (!query) return openMojiCodes;
  const lowerQuery = query.toLowerCase();
  return openMojiCodes.filter(
    (emoji) =>
      emoji.name.toLowerCase().includes(lowerQuery) ||
      emoji.code.toLowerCase().includes(lowerQuery)
  );
}

export function filterAnimations(query: string) {
  if (!query) return lottieAnimations;
  const lowerQuery = query.toLowerCase();
  return lottieAnimations.filter((anim) =>
    anim.name.toLowerCase().includes(lowerQuery)
  );
}
