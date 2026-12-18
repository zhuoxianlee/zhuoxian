# 04-Projects 规则
用途：研究报告、课程作业、脚本与发布内容。
- 每个项目一个文件夹：`04-Projects/<project-slug>/`。
- 文件夹内必须有 `README.md`，Frontmatter：
  ```yaml
  ---
  type: project
  status: idea | drafting | review | published
  deadline: YYYY-MM-DD
  tags: []
  ---
  ```
- 草稿命名：`draft-v<N>.md`；终稿：`final.md`。
- 每个数据/事实都要标来源（链接到 02-Clippings 或 03-Reading 的笔记，或原 URL）。
