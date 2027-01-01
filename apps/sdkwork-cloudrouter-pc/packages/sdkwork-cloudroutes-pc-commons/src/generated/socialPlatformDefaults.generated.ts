// GENERATED FILE - DO NOT EDIT BY HAND.
//
// Source of truth: sdkwork-open-libs crates/sdkwork-open-core/src/social.rs
//   SOCIAL_PLATFORM_DEFAULTS
//
// Regenerate with: node scripts/generate-social-platform-defaults.mjs --write
// Verify with:     node scripts/generate-social-platform-defaults.mjs --check

export const SOCIAL_PLATFORM_DEFAULTS = {
  github: {
    urlPlaceholder: "https://github.com/your-org" as string,
    defaultEnabled: true,
    defaultUrl: "https://github.com/sdkwork-ai" as string,
  },
  twitter: {
    urlPlaceholder: "https://x.com/your-handle" as string,
    defaultEnabled: true,
    defaultUrl: "https://twitter.com" as string,
  },
  linkedin: {
    urlPlaceholder: "https://www.linkedin.com/company/your-org" as string,
    defaultEnabled: true,
    defaultUrl: "https://linkedin.com" as string,
  },
  youtube: {
    urlPlaceholder: "https://www.youtube.com/@your-channel" as string,
    defaultEnabled: false,
    defaultUrl: "" as string,
  },
  weibo: {
    urlPlaceholder: "https://weibo.com/your-account" as string,
    defaultEnabled: false,
    defaultUrl: "" as string,
  },
  xiaohongshu: {
    urlPlaceholder: "https://www.xiaohongshu.com/user/profile/your-id" as string,
    defaultEnabled: false,
    defaultUrl: "" as string,
  },
  bilibili: {
    urlPlaceholder: "https://space.bilibili.com/your-id" as string,
    defaultEnabled: false,
    defaultUrl: "" as string,
  },
  douyin: {
    urlPlaceholder: "https://www.douyin.com/user/your-id" as string,
    defaultEnabled: false,
    defaultUrl: "" as string,
  },
  zhihu: {
    urlPlaceholder: "https://www.zhihu.com/people/your-id" as string,
    defaultEnabled: false,
    defaultUrl: "" as string,
  },
  telegram: {
    urlPlaceholder: "https://t.me/your-channel" as string,
    defaultEnabled: false,
    defaultUrl: "" as string,
  },
  discord: {
    urlPlaceholder: "https://discord.gg/your-invite" as string,
    defaultEnabled: false,
    defaultUrl: "" as string,
  },
  email: {
    urlPlaceholder: "mailto:contact@example.com" as string,
    defaultEnabled: true,
    defaultUrl: "mailto:contact@sdkwork.com" as string,
  },
} as const;
