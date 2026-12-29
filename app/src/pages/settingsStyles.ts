/*
 * Grouped inset rows, the settings idiom the app uses elsewhere: the
 * Extension, Settings, Discord and Listen Together pages.
 */

const row = 'au-set-row';
const integration = 'au-set-row grid! items-center gap-x-3';
const fieldLook = 'au-set-field';
const field = `w-[220px] flex-none ${fieldLook}`;

export const settingsUi = {
  /** The contents down the side, the page's title and its rows. */
  centered: 'au-set',
  /** The front page: the contents alone. */
  front: 'au-set-front',
  body: 'au-set-body',
  group: 'au-set-group',
  sectionHeader: 'au-set-name',
  sectionHeaderFirst: 'au-set-name',
  footer: 'mt-3 type-callout text-secondary',

  row,
  /** A row holding a switch, a select or a field: the whole row is its label. */
  controlRow: `${row} cursor-pointer gap-4`,
  rowText: 'flex min-w-0 flex-1 flex-col gap-0.5',
  /** A name says what a row is; the glyphs before them only gave the eye more to read. */
  rowIcon: 'hidden',
  rowLabel: 'flex-1',
  rowDetail: 'type-callout text-secondary',
  value: 'inline-flex items-center gap-1.5 text-right type-body-reduced text-secondary',
  dot: 'size-2 rounded-full bg-(--au-paper)',

  /** Download rows: browser logo, title and detail, chevron. */
  download:
    'au-set-row grid! grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-x-4',
  updateDot: 'size-2.5 justify-self-center rounded-full bg-key',
  downloadText: 'flex min-w-0 flex-col gap-0.5',
  downloadTitle: 'type-title-3-emphasized text-key',
  downloadDetail: 'type-body text-secondary',
  chevron: 'text-tertiary',
  steps: 'mx-4 mt-2.5 list-decimal ps-[18px] type-body-tall text-secondary [&>li+li]:mt-1',

  /** Integration rows: a coloured app-icon square, the name, the state. */
  integration: `${integration} grid-cols-[24px_minmax(0,1fr)_auto]`,
  /** An integration row without the icon square. */
  integrationPlain: `${integration} grid-cols-[minmax(0,1fr)_auto]`,
  integrationIcon: 'grid size-6 place-items-center rounded-[6px] text-white',
  integrationName: 'min-w-0',
  /** Settings: an integration row that opens a page of its own. */
  linkRow: 'w-full cursor-pointer text-start',
  /** A row's own action, after its status (Connect, Disconnect). */
  inlineButton: 'au-set-act ml-3',
  inlineLink: 'text-key',

  input: field,
  /** The same field, filling what the row leaves (a URL). */
  inputWide: `min-w-0 flex-1 ${fieldLook}`,
  /** A row's main action beside a field (Join, Add). */
  primaryButton: 'au-set-act',
  /** Its quieter sibling (Test, Remove), the same size. */
  secondaryButton: 'au-set-act opacity-70',
};
