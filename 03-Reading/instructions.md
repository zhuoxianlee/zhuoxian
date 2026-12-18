# 03-Reading 规则
用途：电子书划线、文献与书籍精读笔记。
- 命名：`book-<title-slug>.md` 或 `paper-<author>-<year>-<slug>.md`。
- Frontmatter：
  ```yaml
  ---
  type: reading
  title: <书名/论文名>
  author: <作者>
  year: <年份>
  status: reading | done
  tags: []
  ---
  ```
- 结构：`## 核心观点` → `## 划线`（每条附页码/章节）→ `## 难词解释` → `## 延伸讨论`。
- 理论笔记：先解释难词，再讲回它在定义句子里的意思，再给 example。
