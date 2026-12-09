# HTML course: curriculum coverage

Source: `task.md`, COURSE 03 "HTML5 and CSS3", section "HTML" (lines 618–634). The CSS bullets are covered by the separate `css` course.

Target: the WHATWG HTML Living Standard, WCAG 2.2, WAI-ARIA 1.2 and current evergreen browsers.

| Curriculum bullet | Module | Lesson | Subtopic / section | Status |
|---|---|---|---|---|
| HTML document structure | 01 document-structure | anatomy-of-an-html-document | The doctype: standards mode vs quirks mode; What goes in `<head>` vs `<body>`; Character encoding and the viewport meta tag; Tokenisation, the stack of open elements and implied tags; Source HTML vs the live DOM | ✅ |
| Elements and attributes | 01 document-structure | elements-and-attributes | Element anatomy, void elements and optional end tags; Content categories and nesting rules; Global attributes; Boolean attributes and attributes vs properties; Character references and escaping | ✅ |
| Semantic HTML | 02 semantic-html | landmarks-and-sectioning | article vs section vs div; Headings and the outline algorithm myth; Landmark rules; The `<search>` element | ✅ |
| Semantic HTML (text level) | 02 semantic-html | text-level-semantics | Emphasis and importance; Dates, abbreviations and code; Lists, figures and quotations; Links vs buttons; details/summary and dialog | ✅ |
| Forms | 03 forms | forms-and-input-types | Labels; select, textarea, fieldset and buttons; GET vs POST and enctype; exercise `form entry list` | ✅ |
| Input types | 03 forms | forms-and-input-types | Input types and what each gives you; inputmode and autocomplete | ✅ |
| Validation | 03 forms | constraint-validation | required, type, length and range constraints; pattern (anchored, v flag); The constraint validation API; `:invalid` vs `:user-invalid` and accessible errors; Client validation is UX, server validation is security | ✅ |
| Tables | 04 tables-and-media | data-tables | Row groups; scope vs headers/id; colspan, rowspan and colgroup; Layout tables and responsive tables | ✅ |
| Media elements | 04 tables-and-media | images-and-media | Alt text; srcset and sizes; picture; Loading, dimensions and priority; Video, audio, captions (WebVTT) and iframes | ✅ |
| Accessibility | 05 accessibility | accessibility-fundamentals | WCAG POUR and conformance levels; Keyboard access, focus order and tabindex; Skip links and focus management; Colour contrast; Motion, zoom and testing | ✅ |
| ARIA | 05 accessibility | aria | The rules of ARIA use; Accessible names; States must reflect reality; Hiding content; Live regions; exercise `tabs widget` | ✅ |
| SEO fundamentals | 06 seo-and-rendering | seo-and-meta-tags | Title and meta description; Robots directives and robots.txt; Canonical URLs and hreflang; Structured data with JSON-LD | ✅ |
| Meta tags | 06 seo-and-rendering (also 01) | seo-and-meta-tags; anatomy-of-an-html-document | Social previews: Open Graph and Twitter cards; robots meta; charset and viewport meta | ✅ |
| Browser rendering | 06 seo-and-rendering | critical-rendering-path | DOM, CSSOM and the render tree; Layout, paint and composite; Forced synchronous layout; Measuring the critical path | ✅ |
| Browser rendering (loading) | 06 seo-and-rendering | loading-and-resource-hints | async vs defer; preload, preconnect and fetchpriority; Core Web Vitals (LCP, INP, CLS); Speculative loading | ✅ |
