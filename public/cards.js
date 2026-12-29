// All artwork, drawn as SVG in the style of old sailor tattoo sheets:
// heavy ink outlines and a handful of flat colours.

const INK = '#17202b', PAPER = '#fbf1dc', SHADE = '#e4d2ae', RED = '#d3372c', DARKRED = '#97201d',
  GOLD = '#f2b030', DARKGOLD = '#c47f17', TEAL = '#1f8f8a', STEEL = '#c9d5d8', WOOD = '#9a5a2c', DARKWOOD = '#6d3b1c';

const FIELD = {
  green: '#2c9160', yellow: '#eeb02f', purple: '#7350b0', black: '#2a3542',
  king: '#b3261f', pirate: '#e2653a', mermaid: '#2a93a8', tigress: '#f0c04c', escape: '#9fc6cf',
};
const RAY = {
  green: '#37a570', yellow: '#f6c14d', purple: '#8464c1', black: '#384655',
  king: '#cb372c', pirate: '#ee7a4b', mermaid: '#3aa7ba', tigress: '#f8d06a', escape: '#b4d6dc',
};

/** Ink-outlined group; everything inside inherits the outline. */
const inked = (content, width = 4.5) =>
  `<g stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round">${content}</g>`;
/** An arm, a rope, a bone: a thick line with an outline. */
const tube = (d, color, width) =>
  `<path d="${d}" fill="none" stroke-width="${width + 8}"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const circle = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const path = (d, fill = 'none', extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const mirrored = content => `${content}<g transform="matrix(-1 0 0 1 200 0)">${content}</g>`;

const rays = Array.from({ length: 14 }, (_, i) => {
  const at = angle => `${(100 + 300 * Math.cos(angle)).toFixed(1)} ${(150 + 300 * Math.sin(angle)).toFixed(1)}`;
  const angle = (i * 2 * Math.PI) / 14 - 0.1;
  return `M100 150L${at(angle)}L${at(angle + Math.PI / 14)}Z`;
}).join('');

// ---- Suits ----

const skull = (y = 0) => `<g transform="translate(0 ${y})">
  ${path('M72 190 L76 214 Q100 228 124 214 L128 190Z', PAPER)}
  ${path('M88 206V218M100 208V222M112 206V218', 'none', 'stroke-width="3"')}
  ${path('M100 76C62 76 43 104 46 134C47 150 55 158 60 166L62 186C62 192 67 195 73 195H127C133 195 138 192 138 186L140 166C145 158 153 150 154 134C157 104 138 76 100 76Z', PAPER)}
  ${path('M154 134C157 104 138 76 100 76C124 84 136 104 134 130C133 150 122 160 124 195H127C133 195 138 192 138 186L140 166C145 158 153 150 154 134Z', SHADE, 'stroke="none"')}
  ${path('M100 76C62 76 43 104 46 134C47 150 55 158 60 166L62 186C62 192 67 195 73 195H127C133 195 138 192 138 186L140 166C145 158 153 150 154 134C157 104 138 76 100 76Z')}
  ${path('M60 140C58 124 70 118 82 122C94 126 94 142 88 152C80 160 62 156 60 140Z', INK)}
  ${path('M140 140C142 124 130 118 118 122C106 126 106 142 112 152C120 160 138 156 140 140Z', INK)}
  ${path('M100 152L91 170Q96 174 100 169Q104 174 109 170Z', INK, 'stroke-width="2"')}
  ${path('M76 180V194M88 182V195M100 182V195M112 182V195M124 180V194', 'none', 'stroke-width="3"')}
</g>`;

const bones = (y = 0) => ['rotate(33 100 150)', 'rotate(-33 100 150)'].map(turn => `<g transform="translate(0 ${y}) ${turn}">
  ${circle(20, 142, 10, PAPER)}${circle(20, 158, 10, PAPER)}${circle(180, 142, 10, PAPER)}${circle(180, 158, 10, PAPER)}
  <rect x="20" y="142" width="160" height="16" fill="${PAPER}"/><path d="M20 145V155M180 145V155" stroke="${PAPER}" stroke-width="12"/>
</g>`).join('');

const parrot = `
  ${path('M112 196L136 252L146 238L158 246L152 226L164 226L128 178Z', GOLD)}
  ${path('M124 206L146 238M130 196L152 226', 'none', 'stroke-width="3"')}
  ${path('M66 104C64 72 92 58 116 68C146 82 152 138 134 182C124 206 102 206 90 190C74 170 72 144 78 128C70 124 66 114 66 104Z', RED)}
  ${path('M68 98C76 90 90 92 94 104C98 118 88 128 78 128C70 122 66 110 68 98Z', PAPER)}
  ${path('M70 92C50 86 38 104 48 128C54 116 62 114 76 116C78 106 76 98 70 92Z', GOLD)}
  ${path('M52 116C60 108 68 108 76 110', 'none', 'stroke-width="3"')}
  ${circle(83, 105, 4.5, INK, 'stroke="none"')}
  ${path('M110 108C146 112 164 158 146 220C124 214 100 180 98 142C97 124 102 112 110 108Z', TEAL)}
  ${path('M110 108C132 112 146 132 150 158C132 160 112 150 98 142C97 124 102 112 110 108Z', GOLD)}
  ${path('M112 172C124 172 140 172 151 178M124 194C132 194 142 194 150 198M108 128C116 130 122 128 128 122', 'none', 'stroke-width="3"')}
  ${path('M96 68C88 54 96 44 106 46C104 54 112 54 122 48C124 60 116 68 108 70Z', RED)}
  ${tube('M36 210C76 200 104 214 130 206', WOOD, 8)}
  ${path('M96 194V212M108 198V214', 'none', `stroke="${GOLD}" stroke-width="7"`)}
  ${path('M44 206C36 192 24 194 20 200C26 210 36 212 44 206Z', '#8fc46a')}`;

const chest = `
  ${path('M40 128C38 84 62 72 100 72C138 72 162 84 160 128L152 146H48Z', DARKWOOD)}
  ${path('M52 130C52 100 68 88 100 88C132 88 148 100 148 130Z', INK)}
  ${path('M50 158C50 138 64 140 68 128C76 116 88 124 94 116C106 106 116 118 124 122C136 122 134 138 146 142L150 160Z', GOLD)}
  ${[[70, 140], [90, 130], [112, 132], [130, 144], [100, 148], [80, 154], [118, 154]].map(([x, y]) => circle(x, y, 9, GOLD, 'stroke-width="3"')).join('')}
  ${path('M84 128L92 118L100 128L92 140Z', '#e8574a', 'stroke-width="3"')}
  <rect x="38" y="156" width="124" height="66" rx="4" fill="${WOOD}"/>
  ${path('M38 178H162M38 200H162', 'none', 'stroke-width="3"')}
  <rect x="50" y="156" width="15" height="66" fill="${STEEL}"/><rect x="135" y="156" width="15" height="66" fill="${STEEL}"/>
  ${[164, 189, 214].map(y => circle(57.5, y, 1.5, INK) + circle(142.5, y, 1.5, INK)).join('')}
  ${path('M86 156H114V182C114 192 86 192 86 182Z', STEEL)}
  ${circle(100, 170, 4, INK)}${path('M100 170V180')}
  ${circle(30, 226, 9, GOLD, 'stroke-width="3"')}${circle(172, 224, 9, GOLD, 'stroke-width="3"')}`;

const map = `
  <g transform="rotate(-7 100 150)">
  ${path('M44 88C70 98 84 78 108 86C130 94 142 80 158 88V210C142 202 130 216 108 208C84 200 70 220 44 210Z', PAPER)}
  ${path('M58 122C66 108 84 112 92 118C104 116 112 128 104 138C96 150 86 142 78 150C66 152 54 138 58 122Z', '#a9cf9c', 'stroke-width="3"')}
  ${path('M112 176C120 164 140 168 146 178C146 190 130 196 122 192C112 192 108 184 112 176Z', '#a9cf9c', 'stroke-width="3"')}
  ${path('M72 132C86 160 70 178 92 186C108 190 116 168 122 152', 'none', `stroke="${RED}" stroke-width="5" stroke-dasharray="9 9"`)}
  ${path('M118 128L138 148M138 128L118 148', 'none', `stroke-width="13"`)}
  ${path('M118 128L138 148M138 128L118 148', 'none', `stroke="${RED}" stroke-width="7"`)}
  ${path('M42 76C54 76 54 100 44 100C34 100 32 76 42 76ZM42 200C54 200 54 224 44 224C34 224 32 200 42 200Z', SHADE)}
  ${path('M160 76C172 78 168 100 158 100C148 98 150 76 160 76ZM160 198C172 200 168 222 158 222C148 220 150 198 160 198Z', SHADE)}
  </g>
  <g transform="translate(134 212)">${circle(0, 0, 25, GOLD)}${circle(0, 0, 17, PAPER, 'stroke-width="3"')}
  ${path('M-9 9L3 -3L-3 3Z')}${path('M11 -11L4 4L-4 -4Z', RED, 'stroke-width="2.5"')}${path('M-11 11L4 4L-4 -4Z', INK, 'stroke-width="2.5"')}</g>`;

// ---- Characters ----

const crown = `
  ${path('M54 98L44 48L74 70L100 34L126 70L156 48L146 98Q100 82 54 98Z', GOLD)}
  ${path('M54 98Q100 82 146 98L149 84Q100 68 51 84Z', DARKGOLD)}
  ${circle(44, 46, 6, RED)}${circle(100, 32, 7, RED)}${circle(156, 46, 6, RED)}
  ${circle(100, 80, 5, TEAL, 'stroke-width="3"')}${circle(76, 83, 4, RED, 'stroke-width="3"')}${circle(124, 83, 4, RED, 'stroke-width="3"')}`;

const cutlass = `
  ${path('M92 176C84 130 88 80 112 34C118 84 114 134 106 176Z', STEEL)}
  ${path('M100 170C98 130 100 90 109 58', 'none', 'stroke-width="2.5"')}
  ${path('M94 190H106V218H94Z', DARKWOOD)}
  ${path('M78 178C84 170 116 170 122 178C126 192 118 206 108 210C114 200 112 192 106 190H84C78 188 76 184 78 178Z', GOLD)}
  ${circle(100, 221, 6, GOLD)}`;

const king = `
  <g transform="translate(0 10) rotate(44 100 150)">${cutlass}</g><g transform="matrix(-1 0 0 1 200 10) rotate(44 100 150)">${cutlass}</g>
  <g transform="translate(9 22) scale(.91)">${skull(6)}
  ${circle(76, 144, 4, '#ff6a3d', 'stroke="none"')}${circle(124, 144, 4, '#ff6a3d', 'stroke="none"')}
  ${crown}</g>`;

function pirate({ skin, cheek, hair, coat, cloth, hat, beard, patch, woman }) {
  const face = 'M66 112C66 152 80 184 100 184C120 184 134 152 134 112C134 82 66 82 66 112Z';
  return `
  ${woman ? path('M62 104C40 140 52 176 40 204C62 216 138 216 160 204C148 176 160 140 138 104Z', hair) : ''}
  ${path('M28 246C30 206 56 194 84 188H116C144 194 170 206 172 246Z', coat)}
  ${path('M78 186L100 232L122 186L112 176H88Z', PAPER)}
  ${path('M85 200H115M92 215H108', 'none', `stroke="${RED}" stroke-width="5"`)}
  ${path('M84 170H116V188C108 198 92 198 84 188Z', cheek)}
  ${path('M84 188L66 200L84 228L100 246V234L78 186ZM116 188L134 200L116 228L100 246V234L122 186Z', coat)}
  ${path(face, skin)}
  ${path('M66 128C58 122 54 132 58 142C61 149 66 150 69 146M134 128C142 122 146 132 142 142C139 149 134 150 131 146', skin)}
  ${circle(58, 156, 6, 'none', `stroke-width="8"`)}${circle(58, 156, 6, 'none', `stroke="${GOLD}" stroke-width="3.5"`)}
  ${beard ? `
    ${path('M65 134C62 182 78 216 100 222C122 216 138 182 135 134C130 150 124 156 100 154C76 156 70 150 65 134Z', hair)}
    ${path('M84 196C88 204 92 208 96 210M116 196C112 204 108 208 104 210M76 176C78 184 80 188 83 191M124 176C122 184 120 188 117 191', 'none', 'stroke-width="2.5"')}
    ${path('M90 168Q100 176 110 168Q100 164 90 168Z', DARKRED, 'stroke-width="3"')}
    ${path('M100 154C90 144 76 148 66 160C80 168 94 166 100 158C106 166 120 168 134 160C124 148 110 144 100 154Z', hair)}`
  : `${path('M88 164C94 159 98 161 100 163C102 161 106 159 112 164C106 173 94 173 88 164Z', RED, 'stroke-width="3"')}
    ${path('M89 164Q100 167 111 164', 'none', 'stroke-width="2.5"')}`}
  ${path('M99 128C96 138 92 143 94 147C98 150 104 149 106 146', 'none', 'stroke-width="3.5"')}
  ${circle(82, 129, 4.5, INK, 'stroke="none"')}${circle(118, 129, 4.5, INK, 'stroke="none"')}
  ${woman ? path('M74 127C78 121 86 121 90 127M110 127C114 121 122 121 126 127M74 127L69 123M126 127L131 123', 'none', 'stroke-width="3.5"')
    : path('M72 119L91 121M128 119L109 121', 'none', `stroke-width="6"`)}
  ${patch ? path('M66 116L134 124', 'none', 'stroke-width="4"') + path('M106 119C112 115 126 117 131 122C131 134 125 141 117 140C109 138 105 130 106 119Z', INK) : path('M122 137L128 146M118 142L132 141', 'none', `stroke="${DARKRED}" stroke-width="2.5"`)}
  ${hat ? `
    ${path('M66 100C70 60 82 56 100 56C118 56 130 60 134 100Z', cloth)}
    ${path('M24 104C40 60 72 86 100 84C128 86 160 60 176 104C160 118 134 104 100 104C66 104 40 118 24 104Z', cloth)}
    ${path('M29 101C46 72 74 95 100 93C126 95 154 72 171 101', 'none', `stroke="${GOLD}" stroke-width="4"`)}
    ${circle(100, 74, 8, PAPER, 'stroke-width="3"')}${path('M96 81H104V86H96Z', PAPER, 'stroke-width="2.5"')}${circle(97, 74, 1.5, INK)}${circle(103, 74, 1.5, INK)}`
  : `
    ${path('M136 104C152 96 166 104 172 98C172 112 158 118 146 114C158 122 160 134 156 142C146 136 136 124 134 110Z', cloth)}
    ${path('M62 114C56 70 82 60 100 60C118 60 144 70 138 114C122 100 78 100 62 114Z', cloth)}
    ${[[84, 78], [104, 72], [122, 84], [98, 91], [74, 94]].map(([x, y]) => circle(x, y, 3.5, PAPER, 'stroke="none"')).join('')}
    ${circle(137, 107, 6, cloth)}`}`;
}

const PIRATES = [
  { name: 'Red Rosa', woman: true, skin: '#e9b388', cheek: '#cf8f66', hair: '#7c2417', coat: '#2e5f8a', cloth: RED },
  { name: 'Grim Gus', beard: true, patch: true, skin: '#f0c39c', cheek: '#d79d74', hair: '#3a2a22', coat: DARKRED, cloth: '#2a3542', hat: true },
  { name: 'Big Boma', beard: true, skin: '#8a5636', cheek: '#6e4128', hair: '#4b3a37', coat: '#2f7d5b', cloth: GOLD },
  { name: 'Lady Lin', woman: true, patch: true, skin: '#f4cfa6', cheek: '#dba97c', hair: '#1f1c28', coat: '#6b3f8f', cloth: '#6b3f8f', hat: true },
  { name: 'Ginger Finn', beard: true, patch: true, skin: '#f6cdaa', cheek: '#dda27e', hair: '#d8642a', coat: '#2b3d57', cloth: TEAL },
];

const mermaid = (hair, tail, light) => `
  ${circle(42, 96, 7, 'none', `stroke="${PAPER}" stroke-width="3"`)}${circle(34, 118, 4, 'none', `stroke="${PAPER}" stroke-width="3"`)}${circle(164, 74, 6, 'none', `stroke="${PAPER}" stroke-width="3"`)}
  ${path('M100 54C62 50 46 84 54 114C60 138 40 146 44 170C50 188 68 180 74 164C78 176 90 178 96 166H112C118 178 130 176 132 164C140 180 156 182 160 164C162 142 142 136 148 112C156 82 138 52 100 54Z', hair)}
  ${path('M144 206C122 200 118 180 126 168C136 174 143 180 146 190C150 178 162 170 176 172C178 190 164 206 144 206Z', light)}
  ${path('M80 172C70 214 96 238 128 236C148 234 158 220 152 200L139 202C140 212 134 217 126 215C112 212 114 192 120 172Z', tail)}
  ${path('M84 186C92 194 106 194 116 186M84 202C94 210 106 208 114 200M94 218C102 222 112 218 118 210M112 230C118 230 124 224 126 216M136 232C138 226 138 220 137 214', 'none', 'stroke-width="3"')}
  ${tube('M82 146C66 154 64 170 82 178', '#f3c39d', 9)}
  ${tube('M118 146C138 142 140 120 126 104', '#f3c39d', 9)}
  ${path('M84 138C78 152 86 160 80 174Q100 184 120 174C114 160 122 152 116 138Z', '#f3c39d')}
  ${path('M92 124H108V142H92Z', '#dd9f77', 'stroke="none"')}
  ${path('M82 150C84 142 98 142 99 152C98 160 84 160 82 150ZM118 150C116 142 102 142 101 152C102 160 116 160 118 150Z', GOLD, 'stroke-width="3.5"')}
  ${path('M78 100C78 122 88 134 100 134C112 134 122 122 122 100C122 74 78 74 78 100Z', '#f3c39d')}
  ${path('M84 104Q89 109 94 104M106 104Q111 109 116 104', 'none', 'stroke-width="3.5"')}
  ${path('M94 121C97 118 99 119 100 120C101 119 103 118 106 121C102 126 98 126 94 121Z', RED, 'stroke-width="2.5"')}
  ${circle(84, 114, 4, '#ec8a70', 'stroke="none"')}${circle(116, 114, 4, '#ec8a70', 'stroke="none"')}
  ${path('M74 108C70 72 98 66 108 72C130 74 130 96 126 108C116 102 108 94 106 84C100 96 88 102 74 108Z', hair)}
  ${path('M82 70L87 79L97 80L90 87L92 97L82 92L73 97L75 87L68 80L78 79Z', GOLD, 'stroke-width="3"')}`;

const tigress = `
  ${mirrored(circle(56, 88, 19, '#ec8428') + circle(57, 90, 9, '#f4b3a0', 'stroke-width="3"'))}
  ${path('M100 74C130 74 148 92 153 116C166 126 164 140 156 146C164 156 158 168 148 172C140 196 120 216 100 218C80 216 60 196 52 172C42 168 36 156 44 146C36 140 34 126 47 116C52 92 70 74 100 74Z', '#ec8428')}
  ${mirrored(path('M66 118C72 106 88 108 92 120C88 128 74 130 66 118Z', PAPER, 'stroke="none"') + path('M52 150C60 146 72 156 74 166C68 178 58 172 52 166Z', PAPER, 'stroke="none"'))}
  ${path('M100 152C82 150 66 162 68 182C72 200 88 214 100 214C112 214 128 200 132 182C134 162 118 150 100 152Z', PAPER)}
  ${path('M78 180Q100 172 122 180C122 200 112 208 100 208C88 208 78 200 78 180Z', DARKRED)}
  ${path('M90 204C92 194 108 194 110 204Q100 210 90 204Z', '#ee7d70', 'stroke-width="3"')}
  ${mirrored(path('M80 179L85 196L91 177Z', PAPER, 'stroke-width="3"'))}
  ${path('M100 166V175M100 175C94 183 82 184 76 178M100 175C106 183 118 184 124 178')}
  ${path('M88 150C92 144 108 144 112 150C112 158 104 164 100 166C96 164 88 158 88 150Z', RED)}
  ${mirrored(path('M66 132C74 122 88 126 92 138C84 144 72 142 66 132Z', '#f8e04e') + path('M80 128V141', 'none', 'stroke-width="5"')
    + path('M64 124C74 114 86 118 92 126', 'none', 'stroke-width="6"')
    + path('M48 128L64 134L50 138ZM46 152L62 152L52 160ZM54 172L68 164L62 178ZM70 82L78 104L84 78Z', INK, 'stroke-width="2"')
    + path('M84 170H86M80 164H82', 'none', 'stroke-width="4"')
    + path('M70 172L40 168M70 180L42 186', 'none', 'stroke-width="2.5"'))}
  ${path('M94 76L100 112L106 76Z', INK, 'stroke-width="2"')}
  ${circle(38, 102, 7, 'none', 'stroke-width="9"')}${circle(38, 102, 7, 'none', `stroke="${GOLD}" stroke-width="4"`)}`;

const escape = `
  ${path('M92 60H100V196H92Z', WOOD)}${circle(96, 57, 6, GOLD)}
  ${path('M100 68C118 56 132 80 162 66C156 84 158 104 166 122C138 136 122 112 100 126Z', PAPER)}
  ${path('M120 70C118 86 120 102 122 118M142 74C140 90 142 106 146 124', 'none', `stroke="${SHADE}" stroke-width="5"`)}
  ${path('M100 68C118 56 132 80 162 66C156 84 158 104 166 122C138 136 122 112 100 126Z')}
  ${path('M22 172C60 184 140 184 178 172C172 204 154 222 132 224H66C44 222 28 204 22 172Z', WOOD)}
  ${path('M25 184C62 197 138 197 175 184M33 202C68 211 132 211 167 202', 'none', 'stroke-width="3"')}
  ${path('M22 172C60 184 140 184 178 172L180 163C140 175 60 175 20 163Z', RED)}
  ${path('M12 222C24 210 36 212 44 222C54 212 68 212 76 222C86 212 100 212 108 222C118 212 132 212 140 222C150 212 164 212 172 222C178 216 184 214 190 214V292H8V226Z', TEAL)}`;

// ---- Small marks for the card corners ----

const MARKS = {
  king: path('M-15 10L-18 -9L-8 0L0 -13L8 0L18 -9L15 10Z', GOLD),
  pirate: path('M-14 13L12 -14M14 13L-12 -14', 'none', 'stroke-width="9"') + path('M-14 13L12 -14M14 13L-12 -14', 'none', `stroke="${STEEL}" stroke-width="4"`)
    + path('M-15 4L-5 14M15 4L5 14', 'none', `stroke="${GOLD}" stroke-width="4"`),
  mermaid: path('M0 14C-3 6 -16 4 -16 -12C-6 -12 -2 -6 0 0C2 -6 6 -12 16 -12C16 4 3 6 0 14Z', '#7fd6c2'),
  tigress: `<ellipse cx="0" cy="6" rx="10" ry="8" fill="${INK}" stroke="none"/>` + [[-12, -4], [-5, -11], [5, -11], [12, -4]].map(([x, y]) => circle(x, y, 4.2, INK, 'stroke="none"')).join(''),
  escape: path('M-10 15V-14', 'none') + path('M-10 -13C-2 -18 4 -8 15 -13V3C4 8 -2 -2 -10 3Z', PAPER),
};

const NAMES = { king: 'Skull King', tigress: 'Tigress', escape: 'Escape' };
const MERMAIDS = ['Coral', 'Marina'];

function face(id, kind, art, name) {
  const mark = `${circle(0, 0, 25, PAPER)}${MARKS[kind] ?? ''}`;
  return `<symbol id="art-${id}" viewBox="0 0 200 300">
    <rect width="200" height="300" rx="17" fill="${PAPER}"/>
    <g clip-path="url(#art-field)"><rect width="200" height="300" fill="${FIELD[kind]}"/><path d="${rays}" fill="${RAY[kind]}"/></g>
    <rect x="9" y="9" width="182" height="282" rx="11" fill="none" stroke="${INK}" stroke-width="4"/>
    <g transform="${name ? 'translate(0 4)' : 'translate(10 24) scale(.9)'}">${inked(art)}</g>
    ${name ? `${inked(path('M16 254H40V284H16L24 269ZM184 254H160V284H184L176 269Z', DARKRED)
      + path('M30 246H170V278H30Z', RED), 4)}
      <text x="100" y="271" text-anchor="middle" class="card-name" fill="${PAPER}">${name}</text>
      <g transform="translate(36 38)">${inked(mark, 3.5)}</g><g transform="translate(164 38)">${inked(mark, 3.5)}</g>` : ''}
  </symbol>`;
}

const back = `<symbol id="art-back" viewBox="0 0 200 300">
  <rect width="200" height="300" rx="17" fill="${PAPER}"/>
  <rect x="9" y="9" width="182" height="282" rx="11" fill="${DARKRED}" stroke="${INK}" stroke-width="4"/>
  <g clip-path="url(#art-field)"><path d="${rays}" fill="${RED}" opacity=".45"/></g>
  <rect x="9" y="9" width="182" height="282" rx="11" fill="none" stroke="${INK}" stroke-width="4"/>
  <rect x="21" y="21" width="158" height="258" rx="6" fill="none" stroke="${GOLD}" stroke-width="3"/>
  <g transform="translate(20 33) scale(.8)">${inked(bones(6) + skull(0), 5)}</g></symbol>`;

export const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <clipPath id="art-field"><rect x="9" y="9" width="182" height="282" rx="11"/></clipPath></defs>
  ${face('green', 'green', `<g transform="translate(-2 -8)">${parrot}</g>`)}${face('yellow', 'yellow', chest)}${face('purple', 'purple', map)}
  ${face('black', 'black', `<g transform="translate(6 4) scale(.94)">${bones(8)}${skull(0)}</g>`)}
  ${face('king', 'king', king, NAMES.king)}
  ${face('tigress', 'tigress', tigress, NAMES.tigress)}
  ${face('escape', 'escape', escape, NAMES.escape)}
  ${PIRATES.map((look, i) => face(`pirate-${i + 1}`, 'pirate', pirate(look), look.name)).join('')}
  ${face('mermaid-1', 'mermaid', mermaid('#d9482f', '#2fa37c', '#8fdcb0'), MERMAIDS[0])}
  ${face('mermaid-2', 'mermaid', mermaid('#f0b53a', '#7a57b8', '#b99be6'), MERMAIDS[1])}
  ${back}</svg>`;

const COLOR_NAMES = { green: 'Green', yellow: 'Yellow', purple: 'Purple', black: 'Black' };

export function cardName(card) {
  const [kind, n] = card.split('-');
  if (COLOR_NAMES[kind]) return `${COLOR_NAMES[kind]} ${n}`;
  if (kind === 'pirate') return `Pirate ${PIRATES[n - 1].name}`;
  if (kind === 'mermaid') return `Mermaid ${MERMAIDS[n - 1]}`;
  return NAMES[kind];
}

export function cardSvg(card) {
  const [kind, n] = card.split('-');
  const number = COLOR_NAMES[kind]
    ? `<text x="17" y="66" class="card-number">${n}</text><text x="17" y="66" class="card-number" transform="rotate(180 100 150)">${n}</text>` : '';
  const symbol = COLOR_NAMES[kind] || kind === 'escape' ? kind : card;
  return `<svg viewBox="0 0 200 300" class="face" aria-hidden="true"><use href="#art-${symbol}"/>${number}</svg>`;
}
