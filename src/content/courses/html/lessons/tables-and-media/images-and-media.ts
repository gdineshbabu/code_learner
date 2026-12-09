import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "images-and-media",
  title: "Images, Responsive Images, Audio, Video and Embeds",
  level: "intermediate",
  minutes: 35,
  summary: "Serve the right image to every device, avoid layout shift, write useful alt text, and embed accessible audio, video and iframes.",
  objectives: [
    "Write appropriate alt text for informative, functional and decorative images",
    "Use srcset, sizes and picture to deliver responsive images and modern formats",
    "Prevent layout shift with width/height and control loading priority",
    "Embed video and audio with captions, and iframes safely",
  ],
  keyConcepts: ["alt text", "srcset / sizes", "picture / source", "loading=\"lazy\"", "fetchpriority", "video / audio / track", "iframe sandbox"],

  what: `HTML has dedicated elements for media: \`<img>\` for images, \`<picture>\` and \`<source>\` for choosing between image versions, \`<video>\` and \`<audio>\` for time-based media, \`<track>\` for captions and subtitles, \`<svg>\` for inline vector graphics and \`<iframe>\` for embedding another document.

These elements are more than containers. Their attributes tell the browser **which file to download**, **how big it will be before it arrives**, **how urgently to fetch it**, and **how to describe it** to people who cannot see or hear it.`,

  why: `Images are usually the heaviest part of a page, and the **Largest Contentful Paint (LCP)** element on most pages is an image. Sending a 2400px photo to a 360px phone wastes bandwidth and slows the page; sending a 360px image to a 4K screen looks blurry. Responsive image markup lets the browser pick the right file.

Images without dimensions cause **layout shift** (CLS) when they load, pushing text the user was reading. Missing alt text makes images invisible to screen reader users and breaks when images fail to load. Videos without captions exclude deaf and hard-of-hearing users and anyone watching with the sound off. Untrusted iframes can run scripts and navigate your page unless sandboxed.`,

  how: `For \`<img>\` the browser:

1. Reads \`srcset\` (a list of candidate files with **width descriptors** like \`800w\` or **density descriptors** like \`2x\`) and \`sizes\` (how wide the image will be displayed, using media conditions).
2. Computes the needed pixel width: *slot width* (from \`sizes\`) × *device pixel ratio*.
3. Picks a candidate, typically the smallest one that is at least that wide (browsers may choose differently, e.g. reusing a cached larger file or saving data).
4. Uses \`width\`/\`height\` attributes to compute the **aspect ratio** before the file arrives, reserving space.

\`<picture>\` adds control: the browser takes the **first \`<source>\`** whose \`media\` matches and whose \`type\` it supports, then uses that source's \`srcset\`. The inner \`<img>\` is required; it provides \`alt\`, dimensions and the fallback.

\`<video>\`/\`<audio>\` similarly pick the first \`<source>\` with a playable \`type\`, and \`<track kind="captions">\` supplies WebVTT timed text.`,

  subtopics: [
    {
      title: "Alt text: informative, functional and decorative",
      body: `\`alt\` is the text alternative used by screen readers, search engines, and when the image fails to load.

- **Informative** images: describe the information, not the pixels (\`alt="Sales rose 40% from Q1 to Q2"\`, not \`alt="bar chart"\`).
- **Functional** images (an image inside a link or button): describe the action or destination (\`alt="Search"\` on a magnifier icon).
- **Decorative** images: use an **empty** \`alt=""\` so screen readers skip them. Omitting \`alt\` entirely is different: many screen readers then read the file name.
- Do not start with "image of"; screen readers already announce it as an image.

Complex images (charts, diagrams) need a short alt plus a longer description nearby, for example in a \`<figcaption>\` or a data table.`,
    },
    {
      title: "srcset with w and x descriptors, and sizes",
      body: `Use **x descriptors** when the image is always displayed at the same CSS size (logos, avatars): \`srcset="logo.png 1x, logo@2x.png 2x"\`.

Use **w descriptors + \`sizes\`** when the displayed size depends on the layout: \`srcset="a-480.jpg 480w, a-960.jpg 960w, a-1920.jpg 1920w"\` with \`sizes="(min-width: 64rem) 50vw, 100vw"\`. \`sizes\` is needed because the browser chooses the file while parsing HTML, **before CSS layout** has run. If you omit \`sizes\` with w descriptors, it defaults to \`100vw\`. With \`loading="lazy"\` you can write \`sizes="auto"\` so the browser uses the real layout size (check support).`,
      code: {
        language: "html",
        code: `<img
  src="hero-960.jpg"
  srcset="hero-480.jpg 480w, hero-960.jpg 960w, hero-1920.jpg 1920w"
  sizes="(min-width: 64rem) 50vw, 100vw"
  width="1920" height="1080"
  alt="Volunteers planting trees on a hillside">`,
      },
    },
    {
      title: "picture: art direction and modern formats",
      body: `\`<picture>\` is for two jobs: **art direction** (a different crop on small screens, chosen with \`media\`) and **format fallback** (AVIF or WebP with a JPEG fallback, chosen with \`type\`). The browser uses the first matching \`<source>\`, so list the most preferred first. The \`<img>\` is always required and is what actually renders; CSS and \`alt\` go on it.`,
    },
    {
      title: "Loading: dimensions, lazy loading and priority",
      body: `Always set \`width\` and \`height\` (in pixels, without units). Browsers map them to an \`aspect-ratio\` so the box is reserved even when CSS sets \`width: 100%; height: auto\`.

\`loading="lazy"\` defers off-screen images and iframes until the user scrolls near them. **Never lazy-load the LCP image** (usually the hero): it delays the most important paint. Instead, give the hero \`fetchpriority="high"\`. \`decoding="async"\` hints that image decoding need not block other rendering.`,
    },
    {
      title: "Video, audio, captions and iframes",
      body: `\`<video controls>\` gives native, keyboard-accessible controls. Browsers block autoplay **with sound**; \`autoplay muted playsinline\` is generally allowed (and \`playsinline\` stops iOS forcing fullscreen). Provide captions with \`<track kind="captions" srclang="en" src="talk.vtt" label="English" default>\`. Audio-only content needs a transcript.

\`<iframe>\` embeds another document. Give it a \`title\` (its accessible name), \`loading="lazy"\` if below the fold, and \`sandbox\` for untrusted content: an empty \`sandbox\` blocks scripts, forms, popups and same-origin access, and you re-enable only what is needed (\`sandbox="allow-scripts"\`). Never combine \`allow-scripts\` and \`allow-same-origin\` for same-origin content: the frame could remove its own sandbox.`,
    },
  ],

  syntax: {
    body: "The main media patterns side by side:",
    code: {
      language: "html",
      code: `<!-- Responsive photo with modern formats -->
<picture>
  <source type="image/avif" srcset="p-800.avif 800w, p-1600.avif 1600w" sizes="100vw">
  <source type="image/webp" srcset="p-800.webp 800w, p-1600.webp 1600w" sizes="100vw">
  <img src="p-800.jpg" srcset="p-800.jpg 800w, p-1600.jpg 1600w" sizes="100vw"
       width="1600" height="900" alt="Our team at the 2026 conference">
</picture>

<!-- Video with captions -->
<video controls width="1280" height="720" poster="intro.jpg" preload="metadata">
  <source src="intro.webm" type="video/webm">
  <source src="intro.mp4" type="video/mp4">
  <track kind="captions" src="intro.en.vtt" srclang="en" label="English" default>
</video>

<!-- Sandboxed, lazy iframe -->
<iframe src="https://example.com/widget" title="Store locator map"
        loading="lazy" sandbox="allow-scripts" width="600" height="400"></iframe>`,
    },
  },

  examples: [
    {
      id: "alt-kinds",
      title: "Three kinds of alt text",
      level: "basic",
      language: "html",
      code: `<!-- Informative -->
<img src="chart.png" alt="Sign-ups doubled after the redesign, from 1,200 to 2,400 per month"
     width="800" height="400">

<!-- Functional: the image IS the link text -->
<a href="/"><img src="logo.svg" alt="Acme home" width="120" height="40"></a>

<!-- Decorative: skipped by screen readers -->
<img src="divider-swirl.svg" alt="" width="200" height="20">`,
      explanation: "A screen reader reads the chart's conclusion, announces the logo link as \"Acme home, link\", and skips the swirl entirely. If the decorative image had no `alt` attribute at all, many screen readers would read its file name, \"divider-swirl.svg\".",
    },
    {
      id: "srcset-pick",
      title: "How the browser picks from srcset (modelled in JS)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const candidates = [480, 960, 1920]; // widths from srcset "...480w, ...960w, ...1920w"

function pick(slotCssPx, dpr) {
  const needed = slotCssPx * dpr;
  const big = candidates.filter((w) => w >= needed);
  return big.length ? Math.min(...big) : Math.max(...candidates);
}

console.log(pick(360, 1)); // phone, standard screen
console.log(pick(360, 3)); // phone, 3x screen
console.log(pick(640, 2)); // half of a 1280px desktop at 2x
console.log(pick(1400, 2)); // larger than any candidate`,
      expectedOutput: `480
1920
1920
1920`,
      explanation: "The needed width is slot width × device pixel ratio: 360, 1080, 1280 and 2800 device pixels. The model picks the smallest candidate that is large enough, or the largest available. Real browsers follow this idea but may deviate, for example by preferring an already-cached larger image or a smaller one when the user has enabled data saving.",
    },
    {
      id: "art-direction",
      title: "Art direction with picture and media",
      level: "advanced",
      language: "html",
      code: `<picture>
  <source media="(max-width: 40rem)" srcset="team-portrait-crop.jpg"
          width="800" height="1000">
  <img src="team-wide.jpg" width="1600" height="700"
       alt="Our 12-person support team in the Lisbon office">
</picture>`,
      explanation: "On narrow screens the browser uses a tall, tightly cropped photo so faces remain recognisable; on wide screens it uses the panoramic version. `width`/`height` on `<source>` let each crop reserve the right aspect ratio. The `<img>` supplies the shared alt text and fallback.",
    },
    {
      id: "hero-lcp",
      title: "Real-world: an LCP-friendly hero and lazy content images",
      level: "real-world",
      language: "html",
      code: `<!-- Above the fold: fetch early, never lazy -->
<img src="hero-1200.webp"
     srcset="hero-600.webp 600w, hero-1200.webp 1200w, hero-2400.webp 2400w"
     sizes="100vw" width="2400" height="1200"
     fetchpriority="high" alt="Hiking trail at sunrise in the Dolomites">

<!-- Further down: lazy-load -->
<img src="gallery-1.webp" width="800" height="600" loading="lazy" decoding="async"
     alt="Trail map with three marked routes">`,
      explanation: "The hero is likely the LCP element, so it is discovered immediately by the preload scanner and fetched at high priority. Gallery images load only when the user scrolls near them, saving bandwidth. Every image reserves its space via width/height, keeping CLS near zero.",
    },
    {
      id: "vtt",
      title: "A WebVTT caption file",
      level: "intermediate",
      language: "text",
      code: `WEBVTT

00:00:00.000 --> 00:00:03.500
Welcome to the HTML media lesson.

00:00:03.500 --> 00:00:07.000
[upbeat music]
Today we add captions to every video.`,
      explanation: "WebVTT is a plain-text format: a `WEBVTT` header, then cues with start/end timestamps and text. Captions (`kind=\"captions\"`) include sound effects like \"[upbeat music]\"; subtitles (`kind=\"subtitles\"`) translate dialogue only. The browser renders the active cue over the video and exposes a captions toggle in native controls.",
    },
  ],

  internals: `### Image selection happens before layout

The **preload scanner** scans incoming HTML ahead of the main parser and starts fetching images early. At that point no CSS layout exists, so the browser cannot know how wide an \`<img>\` will be. That is why \`sizes\` exists: it lets you tell the browser the layout width in advance. Images inserted by JavaScript or set as CSS backgrounds are invisible to the preload scanner, which is a common cause of slow LCP.

### Aspect-ratio mapping

Browsers' UA stylesheets map the \`width\` and \`height\` attributes to \`aspect-ratio: auto <width> / <height>\`. When CSS sets \`width: 100%; height: auto\`, the height is computed from that ratio immediately, so space is reserved before any image bytes arrive.

### Decoding and priorities

Downloaded images are decoded (decompressed to bitmaps) before painting. Large images can take noticeable time to decode; \`decoding="async"\` lets the browser do this off the critical path. Resource priority is assigned by type and position: images start at low priority and are boosted when found in the viewport; \`fetchpriority="high"\` boosts them from the start.

### Media elements

\`<video>\` selects the first \`<source>\` whose \`type\` passes \`canPlayType\`. \`preload="metadata"\` fetches only duration and dimensions; \`preload="none"\` fetches nothing until play. Autoplay policies differ slightly by browser but all block unmuted autoplay without prior user interaction.

> [!NOTE]
> Native \`loading="lazy"\` for images and iframes is supported in all modern browsers. Lazy-loaded images still need dimensions, otherwise they shift content when they arrive.`,

  mistakes: [
    {
      title: "Lazy-loading the hero image",
      explanation: "`loading=\"lazy\"` delays the request until layout confirms the image is near the viewport, which postpones the LCP. Lazy-load only below-the-fold images.",
      wrong: { language: "html", code: `<img src="hero.webp" loading="lazy" alt="…" width="1600" height="900">` },
      right: { language: "html", code: `<img src="hero.webp" fetchpriority="high" alt="…" width="1600" height="900">` },
    },
    {
      title: "Omitting width and height",
      explanation: "Without dimensions, the browser reserves no space and the page jumps when the image loads (layout shift).",
      wrong: { language: "html", code: `<img src="product.jpg" alt="Blue running shoe" style="width:100%">` },
      right: { language: "html", code: `<img src="product.jpg" alt="Blue running shoe" width="1200" height="900" style="width:100%;height:auto">` },
    },
    {
      title: "Missing alt vs empty alt",
      explanation: "No `alt` attribute means \"alt text unknown\": screen readers may announce the file name. Decorative images need `alt=\"\"`.",
      wrong: { language: "html", code: `<img src="bg-wave-3.png">` },
      right: { language: "html", code: `<img src="bg-wave-3.png" alt="">` },
    },
    {
      title: "Using w descriptors without sizes",
      explanation: "Without `sizes`, the browser assumes the image is `100vw` wide and may download a far larger file than needed for an image shown in a narrow column.",
      wrong: { language: "html", code: `<img srcset="t-400.jpg 400w, t-1600.jpg 1600w" src="t-400.jpg" alt="…">` },
      right: { language: "html", code: `<img srcset="t-400.jpg 400w, t-1600.jpg 1600w" sizes="(min-width: 60rem) 20rem, 50vw" src="t-400.jpg" alt="…">` },
    },
  ],

  bestPractices: [
    "Give every `<img>` an `alt` attribute: meaningful text for informative images, `alt=\"\"` for decorative ones.",
    "Always set `width` and `height` to reserve space; style with `max-width: 100%; height: auto`.",
    "Serve AVIF/WebP through `<picture>` with a JPEG/PNG fallback, and size candidates with `srcset` + `sizes`.",
    "Put `fetchpriority=\"high\"` on the LCP image and `loading=\"lazy\"` only on below-the-fold media.",
    "Provide captions for video and transcripts for audio; never autoplay with sound.",
    "Give iframes a `title`, lazy-load them below the fold and sandbox untrusted embeds.",
  ],

  interview: [
    {
      question: "Why does `<img>` need a `sizes` attribute when using width descriptors?",
      answer: "The browser chooses a srcset candidate while parsing HTML, before CSS layout, so it cannot measure the image's rendered width. `sizes` declares the slot width per media condition; the browser multiplies it by the device pixel ratio and picks a suitable candidate. Without `sizes`, it assumes `100vw`.",
      level: "intermediate",
    },
    {
      question: "When would you use `<picture>` instead of `<img srcset>`?",
      answer: "For art direction (different crops or compositions at different viewport sizes, using `media`) and for format negotiation (AVIF/WebP with fallback, using `type`). For simply serving different resolutions of the same image, `img` with `srcset`/`sizes` is enough and gives the browser more freedom.",
      level: "intermediate",
    },
    {
      question: "How do HTML choices affect Largest Contentful Paint?",
      answer: "LCP is often an image. It improves when the image is in the initial HTML (discoverable by the preload scanner), not lazy-loaded, has `fetchpriority=\"high\"`, uses an efficient format and correctly sized candidate, and is not blocked behind render-blocking resources. CSS background images and JS-inserted images are discovered late.",
      level: "advanced",
    },
    {
      question: "What does `sandbox` on an iframe do?",
      answer: "An empty `sandbox` applies all restrictions: no scripts, no form submission, no popups, no top-level navigation and a unique opaque origin. Tokens like `allow-scripts` or `allow-forms` relax specific restrictions. Combining `allow-scripts` and `allow-same-origin` for same-origin content defeats the sandbox.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "choose-candidate",
      title: "Choose a srcset candidate",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `chooseCandidate(srcset, slotWidth, dpr)`. `srcset` is a string like `\"a.jpg 480w, b.jpg 960w\"`. Return the **URL** of the smallest candidate whose width is ≥ `slotWidth * dpr`; if none is large enough, return the URL of the widest candidate. Candidates may be listed in any order.",
      requirements: ["Parse the comma-separated candidates and their `w` widths", "Compute the needed width as slotWidth × dpr", "Return the URL string"],
      input: `chooseCandidate("s.jpg 400w, m.jpg 800w, l.jpg 1600w", 375, 2)`,
      expectedOutput: `"m.jpg"`,
      starter: `function chooseCandidate(srcset, slotWidth, dpr) {
  const first = srcset.split(",")[0].trim().split(" ")[0];
  return first;
}
`,
      hints: [
        "Split on commas, trim each part, then split on whitespace into `[url, descriptor]`.",
        "`parseInt(\"800w\")` gives 800.",
        "Sort candidates by width, then find the first one with `width >= needed`; fall back to the last.",
      ],
      tests: [
        { description: "2x phone needs 750px", call: `chooseCandidate("s.jpg 400w, m.jpg 800w, l.jpg 1600w", 375, 2)`, expected: "m.jpg" },
        { description: "1x small slot", call: `chooseCandidate("s.jpg 400w, m.jpg 800w, l.jpg 1600w", 300, 1)`, expected: "s.jpg" },
        { description: "nothing big enough → widest", call: `chooseCandidate("s.jpg 400w, m.jpg 800w", 1200, 2)`, expected: "m.jpg" },
        { description: "unsorted input", call: `chooseCandidate("l.jpg 1600w, s.jpg 400w, m.jpg 800w", 500, 1)`, expected: "m.jpg", hidden: true },
        { description: "exact match", call: `chooseCandidate("a.jpg 640w, b.jpg 1280w", 640, 2)`, expected: "b.jpg", hidden: true },
      ],
      solution: `function chooseCandidate(srcset, slotWidth, dpr) {
  const candidates = srcset
    .split(",")
    .map((part) => part.trim().split(/\\s+/))
    .map(([url, descriptor]) => ({ url, width: parseInt(descriptor, 10) }))
    .sort((a, b) => a.width - b.width);
  const needed = slotWidth * dpr;
  const match = candidates.find((c) => c.width >= needed);
  return (match || candidates[candidates.length - 1]).url;
}`,
      explanation: "The needed width is in device pixels, so the slot width (CSS pixels) is multiplied by the device pixel ratio. Sorting makes \"smallest sufficient candidate\" a simple `find`. 375 × 2 = 750, so `m.jpg` (800w) is chosen in the first test.",
    },
    {
      kind: "self-check",
      id: "product-media",
      title: "Mark up a product page's media",
      difficulty: "medium",
      language: "html",
      prompt: "Write the markup for a product page with: (1) a hero product photo (above the fold) available as AVIF and JPEG at 800w and 1600w, displayed at 100vw on mobile and 50vw from 64rem up; (2) a 2-minute demo video with English captions; (3) a below-the-fold embedded third-party reviews widget that needs scripts but nothing else.",
      requirements: ["Use picture with type-based sources", "Reserve space and prioritise the hero", "Caption the video and sandbox the iframe"],
      hints: ["The `sizes` value is `(min-width: 64rem) 50vw, 100vw`.", "The iframe needs `title`, `loading=\"lazy\"` and `sandbox=\"allow-scripts\"`."],
      checklist: [
        "`<picture>` has an AVIF `<source type=\"image/avif\">` before the `<img>` fallback, both with `srcset` and the same `sizes`",
        "The `<img>` has descriptive `alt`, `width`, `height` and `fetchpriority=\"high\"`, and no `loading=\"lazy\"`",
        "`<video controls>` has at least one `<source type>` and a `<track kind=\"captions\" srclang=\"en\" label=\"English\">`",
        "The video does not autoplay with sound",
        "The iframe has a `title`, `loading=\"lazy\"`, width/height and `sandbox=\"allow-scripts\"` only",
      ],
      solution: `<picture>
  <source type="image/avif"
          srcset="shoe-800.avif 800w, shoe-1600.avif 1600w"
          sizes="(min-width: 64rem) 50vw, 100vw">
  <img src="shoe-800.jpg"
       srcset="shoe-800.jpg 800w, shoe-1600.jpg 1600w"
       sizes="(min-width: 64rem) 50vw, 100vw"
       width="1600" height="1200" fetchpriority="high"
       alt="Trailrunner 3 shoe in blue, side view">
</picture>

<video controls preload="metadata" width="1280" height="720" poster="demo.jpg">
  <source src="demo.mp4" type="video/mp4">
  <track kind="captions" src="demo.en.vtt" srclang="en" label="English" default>
</video>

<iframe src="https://reviews.example.com/widget?p=123"
        title="Customer reviews for Trailrunner 3"
        width="600" height="500" loading="lazy" sandbox="allow-scripts"></iframe>`,
      explanation: "The hero is discoverable, prioritised and sized; the browser picks AVIF when supported. The video is user-initiated and captioned. The widget is deferred until needed and can run scripts but cannot submit forms, open popups, navigate your page or access your origin.",
    },
  ],

  quiz: [
    {
      id: "q-decorative",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "How should a purely decorative image be marked up?",
      options: ["Omit the alt attribute", "`alt=\"decorative image\"`", "`alt=\"\"`", "`alt=\" \"` with a space"],
      answer: 2,
      optionNotes: ["Missing alt can cause screen readers to read the file name.", "This text adds noise for screen reader users.", null, "Use a truly empty value."],
      explanation: "An empty `alt` tells assistive technology the image is presentational and should be skipped.",
    },
    {
      id: "q-srcset-calc",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`srcset=\"a.jpg 400w, b.jpg 800w, c.jpg 1200w\" sizes=\"50vw\"`. On a 1000px-wide viewport with DPR 2, which file does a browser following the \"smallest sufficient\" rule choose?",
      options: ["a.jpg", "b.jpg", "c.jpg", "None; it uses src"],
      answer: 2,
      explanation: "Slot width = 50vw = 500 CSS px. Needed = 500 × 2 = 1000 device px. The smallest candidate ≥ 1000 is c.jpg (1200w).",
    },
    {
      id: "q-lazy-hero",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Adding `loading=\"lazy\"` to the hero image improves Largest Contentful Paint.",
      answer: false,
      explanation: "Lazy loading delays the request for an image that is visible immediately, making LCP worse. Use `fetchpriority=\"high\"` instead.",
    },
    {
      id: "q-picture-img",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What is wrong with this markup?",
      code: { language: "html", code: `<picture>\n  <source type="image/avif" srcset="a.avif">\n  <source type="image/webp" srcset="a.webp">\n</picture>` },
      options: ["AVIF must come after WebP", "The required `<img>` element is missing, so nothing renders", "`srcset` cannot be used on source", "Nothing is wrong"],
      answer: 1,
      explanation: "`<picture>` only chooses a source for its `<img>`. Without the `<img>` there is nothing to render, no alt text and no fallback.",
    },
    {
      id: "q-media-multi",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "A marketing team wants a background video that plays automatically on page load. Which attributes make browsers allow it? (Select all that apply)",
      options: ["autoplay", "muted", "playsinline", "controls"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Controls are good practice but not what permits autoplay."],
      explanation: "Browsers permit autoplay when the video is muted; `playsinline` keeps iOS from forcing fullscreen. Consider honouring `prefers-reduced-motion` and providing a pause control.",
    },
  ],

  recap: [
    "Alt text conveys meaning or function; decorative images get `alt=\"\"`.",
    "`srcset` + `sizes` let the browser pick a file by slot width × DPR; `sizes` is needed because selection happens before layout.",
    "`<picture>` handles art direction (`media`) and format fallback (`type`); its `<img>` is required.",
    "`width`/`height` reserve space via aspect-ratio and prevent layout shift.",
    "Prioritise the LCP image; lazy-load only below-the-fold media.",
    "Video needs captions (`<track>`); iframes need a title and, for untrusted content, `sandbox`.",
  ],

  flashcards: [
    { id: "fc-sizes", kind: "concept", front: "Why does `sizes` exist?", back: "Images are selected before layout, so the browser needs to be told how wide the image slot will be." },
    { id: "fc-alt-empty", kind: "syntax", front: "Decorative image markup?", back: "`<img src=\"…\" alt=\"\">`: empty alt, attribute present." },
    { id: "fc-dims", kind: "mistake", front: "What happens if images have no width/height?", back: "No space is reserved, so content shifts when they load (CLS)." },
    { id: "fc-track", kind: "definition", front: "What does `<track kind=\"captions\">` provide?", back: "Timed text (WebVTT) including dialogue and relevant sounds, displayed over video." },
  ],

  references: [
    { label: "MDN: Responsive images", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Responsive_images" },
    { label: "MDN: <img> element", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img" },
    { label: "web.dev: Optimize Largest Contentful Paint", url: "https://web.dev/articles/optimize-lcp" },
    { label: "W3C WAI: Images tutorial (alt decision tree)", url: "https://www.w3.org/WAI/tutorials/images/decision-tree/" },
  ],
};

export default lesson;
