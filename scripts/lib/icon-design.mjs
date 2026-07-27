// The project's icon design: a T-tetromino on a dark field, shared by every
// generated icon (Chrome toolbar icons, VS Code Marketplace icon).
export const ICON_COLOR_MAP = {
  0: [0x12, 0x14, 0x1c, 0xff], // background
  1: [0xa0, 0x00, 0xf0, 0xff], // T-piece
  2: [0x00, 0xf0, 0xf0, 0xff], // border accent
};

export const ICON_GRID = [
  [2, 2, 2, 2, 2, 2, 2, 2],
  [2, 0, 0, 0, 0, 0, 0, 2],
  [2, 0, 0, 1, 0, 0, 0, 2],
  [2, 0, 1, 1, 1, 0, 0, 2],
  [2, 0, 0, 0, 0, 0, 0, 2],
  [2, 0, 0, 0, 0, 0, 0, 2],
  [2, 0, 0, 0, 0, 0, 0, 2],
  [2, 2, 2, 2, 2, 2, 2, 2],
];
