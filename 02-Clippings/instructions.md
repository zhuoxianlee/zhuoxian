# 02-Clippings 规则
用途：网页剪藏、长视频文稿、推文提取。
- 命名：`clip-YYYYMMDD-<short-slug>.md`，例如 `clip-20261128-fed-rate-cut.md`。
- Frontmatter：
  ```yaml
  ---
  type: clipping
  source: <URL>
  author: <作者/频道>
  published: YYYY-MM-DD
  clipped: YYYY-MM-DD
  tags: []
  ---
  ```
- 结构：`## 摘要`（3–5 个 point）→ `## 原文摘录` → `## 我的想法`。
- 必须保留来源链接和发布日期，方便 check 资料是否最新。
