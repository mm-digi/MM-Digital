// Builds the MM Academy Word templates into content/academy/*/downloads/.
// Usage: node scripts/academy/make-documents.cjs content/academy   (needs: npm install --no-save docx)
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType,
  ShadingType, BorderStyle, LevelFormat, AlignmentType, Footer,
} = require("docx");

const ROOT = process.argv[2]; // content/academy
const PINK = "E8606E";
const GREY = "6B6B6B";
const FULL = 9026; // A4 width minus 1" margins, in DXA

const styles = {
  default: { document: { run: { font: "Arial", size: 22 }, paragraph: { spacing: { after: 120, line: 300 } } } },
  paragraphStyles: [
    { id: "Title", name: "Title", basedOn: "Normal", run: { font: "Arial", size: 44, bold: true }, paragraph: { spacing: { before: 0, after: 120 }, keepNext: true } },
    { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: "Arial", size: 30, bold: true, color: PINK }, paragraph: { spacing: { before: 360, after: 120 }, keepNext: true, outlineLevel: 0 } },
    { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: "Arial", size: 24, bold: true }, paragraph: { spacing: { before: 240, after: 80 }, keepNext: true, outlineLevel: 1 } },
  ],
};
const numbering = {
  config: [
    { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
    { reference: "numbers", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
  ],
};

const p = (text, opts = {}) => new Paragraph({ children: [new TextRun({ text, ...opts })] });
const hint = (text) => new Paragraph({ children: [new TextRun({ text, italics: true, color: GREY, size: 20 })] });
const h1 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_1 });
const h2 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 });
const bullet = (text) => new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun(text)] });
const rich = (parts) => new Paragraph({ children: parts.map(([t, o]) => new TextRun({ text: t, ...(o || {}) })) });

const border = { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC" };
const borders = { top: border, bottom: border, left: border, right: border };

function cell(text, width, { head = false, example = false, minLines = 1 } = {}) {
  const lines = [];
  lines.push(new Paragraph({ children: [new TextRun({ text: text || "", bold: head, color: head ? "FFFFFF" : example ? GREY : undefined, italics: example })] }));
  for (let i = 1; i < minLines; i++) lines.push(new Paragraph(""));
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders,
    shading: head ? { type: ShadingType.CLEAR, color: "auto", fill: "222222" } : undefined,
    margins: { top: 100, bottom: 100, left: 140, right: 140 },
    children: lines,
  });
}

/** Table with a header row, an optional grey example row and blank rows to fill in. */
function table(headers, widths, { example, blank = 3, lines = 1 } = {}) {
  const rows = [new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, widths[i], { head: true })) })];
  if (example) rows.push(new TableRow({ children: example.map((t, i) => cell(t, widths[i], { example: true })) }));
  for (let r = 0; r < blank; r++) rows.push(new TableRow({ children: widths.map((w) => cell("", w, { minLines: lines })) }));
  return new Table({ width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths, rows });
}

/** Two-column form: a label on the left, space to answer on the right. */
function form(labels, widths = [3600, 5426]) {
  return new Table({
    width: { size: widths[0] + widths[1], type: WidthType.DXA },
    columnWidths: widths,
    rows: labels.map((l) => new TableRow({ children: [cell(l, widths[0], { head: true }), cell("", widths[1])] })),
  });
}

/** A labelled box to write in. */
function box(label, lines = 3, example) {
  const children = [new Paragraph({ children: [new TextRun({ text: label, bold: true })] })];
  if (example) children.push(new Paragraph({ children: [new TextRun({ text: `Example: ${example}`, italics: true, color: GREY, size: 20 })] }));
  for (let i = 0; i < lines; i++) children.push(new Paragraph(""));
  return new Table({
    width: { size: FULL, type: WidthType.DXA },
    columnWidths: [FULL],
    rows: [new TableRow({ children: [new TableCell({ width: { size: FULL, type: WidthType.DXA }, borders, margins: { top: 120, bottom: 120, left: 160, right: 160 }, children })] })],
  });
}
const gap = () => new Paragraph({ spacing: { after: 60 }, children: [] });

function doc(title, intro, body) {
  return new Document({
    creator: "MM Digital",
    title,
    styles,
    numbering,
    sections: [{
      properties: { page: { margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "MM Academy · mm-digi.co.uk/academy · For your own business use", size: 16, color: GREY })] })] }) },
      children: [
        new Paragraph({ children: [new TextRun({ text: "MM ACADEMY", bold: true, color: PINK, size: 18 })] }),
        new Paragraph({ text: title, heading: HeadingLevel.TITLE }),
        ...intro.map((t) => hint(t)),
        ...body,
      ],
    }],
  });
}

async function save(d, course, name) {
  const dir = path.join(ROOT, course, "downloads");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), await Packer.toBuffer(d));
  console.log("saved", course, name);
}

// ------------------------------------------------------------ One-page plan
const plan = doc("Your One-Page Marketing Plan", [
  "Fill this in as you work through Marketing Foundations. Grey italic text shows an example: replace it with your own.",
], [
  h1("1. Your goal for the next 90 days"),
  box("One number you want to hit", 2, "10 new enquiries a month by the end of March"),
  h1("2. Your ideal customer"),
  box("My ideal customer is…", 5, "A busy parent in Exeter, aged 30 to 50, who wants a spotless home but can't find a cleaner they trust."),
  h1("3. Your message"),
  box("We help [ideal customer] [get result] without [the thing they're worried about].", 3, "We help busy families in Exeter get a spotless home every week without the hassle of finding a reliable cleaner."),
  h2("Benefits and proof"),
  table(["Benefit (what it means for them)", "Proof (reviews, photos, numbers)"], [4513, 4513], {
    example: ["Come home to a clean house every Friday", "120+ five-star Google reviews"], blank: 3,
  }),
  h1("4. Your channels"),
  hint("Pick two or three at most."),
  table(["Channel", "How often", "Who's responsible"], [3609, 2708, 2709], { example: ["Google Business Profile", "Post weekly, reply to every review", "Sam"], blank: 3 }),
  h1("5. Your budget"),
  form(["Money per month (£)", "Hours per month", "Where the money goes"]),
  h1("6. How you'll measure it"),
  box("Where will you count your goal each month?", 3, "Enquiry form submissions, calls from Google Business Profile and asking every new customer how they found us."),
  h1("7. Monthly review"),
  hint("Put a reminder in your calendar for the same day each month."),
  table(["Month", "Result vs goal", "Best channel", "One change for next month"], [1800, 2200, 2200, 2826], { blank: 3, lines: 1 }),
]);

// ------------------------------------------------------------ Brand guidelines
const brand = doc("Brand Guidelines Template", [
  "Fill this in as you work through Branding & Brand Strategy. Keep it short, add real examples, and share it with anyone who creates anything for your business.",
  "Grey italic text shows an example: replace it with your own.",
], [
  h1("1. Brand summary"),
  box("Positioning statement", 3, "For busy professionals in Exeter, Fresh Paws is the dog grooming salon that fits around your working day, because we open early, collect and drop off."),
  gap(),
  box("Our story in one line", 2, "Started by a vet nurse who wanted grooming to feel calm for dogs and easy for owners."),
  h2("Our values (as things customers will notice)"),
  table(["Value", "What it looks like in practice"], [2600, 6426], { example: ["Straight-talking", "We tell you the real price up front, even when it's not what you want to hear."], blank: 3 }),
  h1("2. Tone of voice"),
  table(["We are…", "…but not"], [4513, 4513], { example: ["Friendly: warm and approachable", "Over-familiar or full of slang"], blank: 3 }),
  h2("Writing rules"),
  form(["We or I?", "Contractions (we're, you'll)?", "Emojis? Where?", "Clients or customers?", "Words we always use", "Words we never use"]),
  h2("Before and after"),
  box("Before", 2, "We are pleased to offer a comprehensive range of landscaping solutions."),
  gap(),
  box("After", 2, "From tidy-ups to total transformations, we'll make your garden somewhere you love spending time."),
  h1("3. Logo"),
  table(["Version", "When to use it", "File names"], [2600, 3800, 2626], { example: ["Main logo", "Website header, signage, print", "logo-main.svg, logo-main.png"], blank: 3 }),
  rich([["Minimum size: ", { bold: true }], ["______ px wide on screen, ______ mm in print", {}]]),
  h2("Please don't"),
  bullet("Stretch, squash or rotate the logo"),
  bullet("Change its colours or add effects like shadows"),
  bullet("Put it on a busy photo or a background with poor contrast"),
  bullet("Crowd it: leave clear space around it"),
  h1("4. Colours"),
  table(["Colour name", "HEX (screen)", "CMYK (print)", "Use it for"], [2200, 2000, 2200, 2626], { example: ["Fresh Green", "#2E7D5B", "75, 15, 70, 15", "Headings, buttons"], blank: 4 }),
  h1("5. Fonts"),
  table(["Use", "Font", "Where to get it"], [2200, 3400, 3426], { example: ["Headings", "Playfair Display", "Google Fonts (free)"], blank: 2 }),
  h1("6. Photography and imagery"),
  table(["We use…", "We avoid…"], [4513, 4513], { example: ["Bright, natural light; real customers and team", "Cheesy stock photos; dark or cluttered shots"], blank: 3 }),
  h1("7. Where our brand appears"),
  hint("Tick each one once it matches these guidelines."),
  table(["Place", "Matches? (✓)", "What needs fixing"], [3200, 1800, 4026], { example: ["Website", "✓", ""], blank: 6 }),
]);

// ------------------------------------------------------------ Email templates
function emailBlock(name, when, subjects, preview, bodyLines, button) {
  return [
    h1(name),
    rich([["When it sends: ", { bold: true }], [when, {}]]),
    h2("Subject line options"),
    ...subjects.map((s) => bullet(s)),
    rich([["Preview text: ", { bold: true }], [preview, {}]]),
    h2("Email"),
    box("Copy, paste and edit the text in [square brackets]", 0),
    ...bodyLines.map((l) => p(l)),
    rich([["Button: ", { bold: true }], [button, { color: PINK, bold: true }]]),
  ];
}
const email = doc("Welcome Series & Automation Email Templates", [
  "Templates for the emails in Email Marketing & Automation. Replace everything in [square brackets], keep each email short, and write the way you'd speak to a customer.",
], [
  ...emailBlock("Welcome email 1: Thank you", "Straight away, when someone joins your list",
    ["Welcome to [business name], [first name]", "Here's your [guide / discount] 🎁", "You're in! Here's what happens next"],
    "Plus what to expect from us (no spam, promise).",
    ["Hi [first name],", "Thanks for joining us at [business name]. As promised, here's your [guide / discount code / checklist]: [link or code].", "Every [week / month] we'll send you [what they'll get, e.g. seasonal tips and first look at new stock]. Nothing more.", "Quick question: what made you sign up? Just hit reply and let me know. I read every one.", "[Your name]", "[Business name]"],
    "Get your [guide / discount]"),
  ...emailBlock("Welcome email 2: Our story", "Two days after email 1",
    ["Why I started [business name]", "The story behind [business name]", "[First name], can I tell you something?"],
    "And what we do differently.",
    ["Hi [first name],", "[Two or three sentences on why you started: what frustrated you, or what was missing.]", "Today we help [who you help] to [result]. What makes us different is [your difference].", "[Add a photo of you or your team here.]", "Speak soon,", "[Your name]"],
    "Meet the team"),
  ...emailBlock("Welcome email 3: Proof and a tip", "Four days after email 1",
    ["What [customer name] said about us", "One tip that'll save you [time / money]", "Real results from real customers"],
    "Plus a quick tip you can use today.",
    ["Hi [first name],", "Here's what [customer name] said after [what you did for them]: \"[short review]\"", "And here's a tip that helps almost everyone: [one genuinely useful tip].", "If you have any questions, just reply.", "[Your name]"],
    "See more reviews"),
  ...emailBlock("Welcome email 4: The offer", "Seven days after email 1",
    ["Your [discount] ends on [day]", "Ready when you are, [first name]", "A little something to get you started"],
    "[Offer] for new customers, until [date].",
    ["Hi [first name],", "If you've been thinking about [booking / ordering / getting in touch], now's a great time. [Your offer, e.g. 10% off your first order] until [date].", "Here's how it works: [one or two simple steps].", "Any questions? Just reply and I'll help.", "[Your name]"],
    "[Book now / Shop now / Claim your offer]"),
  ...emailBlock("Automation: Thank you and review request", "Three days after a purchase or appointment",
    ["How did we do, [first name]?", "Thank you from [business name]", "Got 30 seconds?"],
    "Your feedback helps other people find us.",
    ["Hi [first name],", "Thanks so much for choosing [business name] for your [service / order]. I hope you're [loving it / happy with the result].", "If you have a moment, a quick Google review would mean a lot. It helps other people like you find us: [review link]", "And if anything wasn't perfect, please reply and tell me. I'll put it right.", "[Your name]"],
    "Leave a review"),
  ...emailBlock("Automation: Rebooking reminder", "When a customer is due again (e.g. six weeks after their last visit)",
    ["Time for your next [service], [first name]?", "It's been [six weeks] already!", "Shall we get you booked in?"],
    "Slots are going fast for [month].",
    ["Hi [first name],", "It's been about [six weeks] since your last [service], so you're probably due another.", "Book online in under a minute: [booking link]. Or just reply with a day that suits you.", "See you soon,", "[Your name]"],
    "Book now"),
]);

(async () => {
  await save(plan, "marketing-foundations", "MM-Academy-One-Page-Marketing-Plan.docx");
  await save(brand, "branding-and-brand-strategy", "MM-Academy-Brand-Guidelines-Template.docx");
  await save(email, "email-marketing-and-automation", "MM-Academy-Email-Templates.docx");
})();
