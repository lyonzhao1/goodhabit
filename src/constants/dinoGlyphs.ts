// 由 scripts/build-dino-font.mjs 自动生成，勿手改
// 恐龙 + 海马专属矢量字形，配合 assets/fonts/DinoIcons.ttf 使用
export const DINO_GLYPHS = {
  eoraptor: 57345,
  plateosaurus: 57346,
  herrerasaurus: 57347,
  pteranodon: 57348,
  brachiosaurus: 57349,
  stegosaurus: 57350,
  allosaurus: 57351,
  diplodocus: 57352,
  archaeopteryx: 57353,
  tyrannosaurus: 57354,
  triceratops: 57355,
  ankylosaurus: 57356,
  parasaurolophus: 57357,
  velociraptor: 57358,
  pachycephalosaurus: 57359,
  maiasaura: 57360,
  spinosaurus: 57361,
  mosasaurus: 57362,
  starfish: 57363,
  scallop: 57364,
  hammerhead: 57365,
  anglerfish: 57366,
  orca: 57367,
  seahorse: 57368,
} as const;

export type DinoGlyphName = keyof typeof DINO_GLYPHS;
