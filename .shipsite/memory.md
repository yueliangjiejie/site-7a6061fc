# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
_(none yet)_

## Lessons
- 2026-11-28 · 设计阶段渲染浏览器多次全忙（site_browser_busy）跨回合持续：首页首屏草稿已保存于 render_draft，补画只需发空 edits（pages=/，states ready,working,result），不要重发整份 html。 — why: 本设计运行 3 个回合内 10+ 次渲染调用全部因 no_free_browser 失败，草稿从未真正渲染；重发整页 html 会浪费额度且可能覆盖已修复版本。 (from run_3f8395e2-3ba-design)
