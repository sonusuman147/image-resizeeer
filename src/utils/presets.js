// Named output sizes, grouped by where they're used.
// Each preset is intentionally exact to the platform's current spec.
export const presetGroups = [
  {
    label: 'Instagram',
    items: [
      { name: 'Post (Square)', width: 1080, height: 1080 },
      { name: 'Post (Portrait)', width: 1080, height: 1350 },
      { name: 'Story / Reel', width: 1080, height: 1920 },
    ],
  },
  {
    label: 'Facebook',
    items: [
      { name: 'Post', width: 1200, height: 630 },
      { name: 'Cover Photo', width: 820, height: 312 },
    ],
  },
  {
    label: 'LinkedIn',
    items: [
      { name: 'Profile Photo', width: 400, height: 400 },
      { name: 'Banner', width: 1584, height: 396 },
    ],
  },
  {
    label: 'YouTube',
    items: [
      { name: 'Thumbnail', width: 1280, height: 720 },
      { name: 'Channel Art', width: 2560, height: 1440 },
    ],
  },
  {
    label: 'X (Twitter)',
    items: [{ name: 'Header', width: 1500, height: 500 }],
  },
  {
    label: 'Messaging',
    items: [{ name: 'WhatsApp Profile', width: 500, height: 500 }],
  },
  {
    label: 'Documents',
    items: [{ name: 'Passport Photo', width: 600, height: 600 }],
  },
]

export const allPresets = presetGroups.flatMap((g) =>
  g.items.map((i) => ({ ...i, group: g.label }))
)
