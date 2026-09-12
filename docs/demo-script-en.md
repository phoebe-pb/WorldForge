# WorldForge 五分钟 Demo Script

这版脚本的操作提示用中文，现场说的话全部用简短、口语化的英文。

## Demo 前准备

- 左边窗口：User A，开始时停在 Login 页面。
- 右边窗口：User B，提前登录，但先不要展示。
- User A：当前没有自己拥有的 World；是 `World B` 的 Viewer。
- User B：是 `World B` 的 Owner。
- `World B`：设为 `Public Collaborate`，预置 Character `Alex` 和 Location `Old Place`。
- 确保两边没有旧的 invitation、access request 或 pull request。
- 实际账号建议直接命名为 `User A`、`User B`；下文用 `userb@example.com` 代表 User B 的真实注册邮箱。
- 提前把要输入的内容放在剪贴板或记事本中，避免现场慢慢打字。

账号切换只有三次：**A → B → A → B**。不要现场展示注册；US01 只要求 Login/Logout，没有 Register 的 User Story。

## 0:00–0:25 — 开场与登录

| 中文操作 | 英文讲稿 |
|---|---|
| 在左边窗口输入 User A 的 email/password，点 **Login**。 | “Hi, this is a quick demonstration of the major completed features in WorldForge. I’ll start by logging in as User A.” |
| 登录后指一下右上角用户名和 Dashboard 的 **Welcome back, User A**。 | “The current user’s name is shown here, so we always know which account is active.” |
| 指一下 **My Worlds → No worlds yet**。 | “User A does not own a world yet, so let’s create one.” |

覆盖：US01。

## 0:25–0:55 — 创建 World A，并邀请 B 为 Co-owner

| 中文操作 | 英文讲稿 |
|---|---|
| 点 **Create New World**。输入 Name：`World A`；Description：`A simple demo world.` | “I’ll create World A with a name and a short description.” |
| Visibility 选 **Private Group**。在 **Co-owner emails** 输入 `userb@example.com`，点 **Create World**。 | “This is a private group, so access is invitation-based. I’m inviting User B as a co-owner during creation.” |
| 创建成功后指一下 Owner 标识。 | “User A becomes the owner immediately. User B will only become a co-owner after accepting the invitation.” |

覆盖：US02、US16 的 invitation 部分。

## 0:55–1:55 — Entity types 与 Entity 管理

| 中文操作 | 英文讲稿 |
|---|---|
| 进入 **Entities**，指一下 `Character`、`Location`、`Faction`、`Organisation`。 | “Every new world starts with four predefined entity types, each with its own structured fields.” |
| 点 **New Type**，Name 输入 `Item`，创建。 | “Owners can also add a simple custom type. A custom type keeps the form lightweight with just a name and a summary.” |
| 新建 Character：Name `Alex`；Age `25`；Gender `Male`；Species `Human`；Occupation/Role `Guide`；Summary `Main character.` | “Here I’m creating a Character. The form changes with the selected type, so Character gives us fields such as age, gender, species and role.” |
| 新建 Location：Name `City`；Type `City`；Region `Central`；Climate `Mild`；Terrain `Urban`；Summary `Main location.` | “Location has a different schema, but the same clear create flow.” |
| 新建 Item：Name `Key`；Summary `Opens the city gate.` | “The custom Item type only asks for its name and summary. Name is required, so an unnamed entity cannot be submitted.” |
| 打开 `Alex`，点 **Edit**，把 Summary 改成 `Main character and city guide.`，保存。 | “Because User A is the owner, this edit is applied directly and recorded as a new version.” |
| 打开 `Key`，点 **Remove** 并确认。 | “Owners can also remove an entity directly. Its history is still traceable through version control.” |

覆盖：US03–US09 中 owner/custom/predefined/validation/direct create-edit-delete 部分。

## 1:55–2:45 — Relationship、Graph、Search 与 Version Control

| 中文操作 | 英文讲稿 |
|---|---|
| 进入 **Relationships**，创建：Source `Alex`；Label `lives in`；Target `City`。 | “Relationships connect two entities with a custom, directed label.” |
| 再快速创建反向关系：Source `City`；Label `is home to`；Target `Alex`。 | “The opposite direction is stored as a separate relationship, so the meaning stays explicit.” |
| 打开 `Alex` 的关系详情，指 incoming/outgoing、label、source、target。 | “The detail view separates incoming and outgoing connections and shows both endpoints.” |
| 进入 **World Overview → Graph**；拖动一个 node、滚轮 zoom、拖动画布 pan、点 **Fit graph to view**；分别点 node 和 edge。 | “The graph uses type colours and directed, labelled links. We can pan, zoom, move nodes, fit the graph, and inspect either an entity or a relationship.” |
| 回 **Relationships**，把 `lives in` 改成 `works in`；再 Remove `works in`。 | “Relationship edits update the graph. Removing a relationship removes only the link—the two entities remain.” |
| 在 Entities 搜索 `Alex`；之后点 **Version Control**，指一下刚才的 create/edit/delete records。 | “Search finds accessible content quickly, and version control records the changes made by the owner.” |

覆盖：US10–US15；同时覆盖 US07–US09 的 owner version history。

> 现场不要故意提交 self-link、duplicate link 或跨 World link。只需在关系表单处补一句：  
> “The form also rejects self-links, duplicate links, and entities from another world.”

## 2:45–3:20 — AI assistance

| 中文操作 | 英文讲稿 |
|---|---|
| 点 **AI Assistant → Improve an existing entity**，选择 `Alex`；Reference 选择 `City`；Prompt 输入 `Write a short background for Alex that fits this world.`，点 **Generate draft**。 | “The assistant uses canonical information from this world and the selected references. The response is streamed as it is generated, but it is still only a draft.” |
| 展开 **Settings used for this draft**，指一下 Alex/City；在生成结果里改一两个词。 | “We can inspect the references and edit the result before adopting anything.” |
| 确认 destination、Name、Summary，点 **Save to world**。 | “User A is the owner, so the reviewed name and summary are saved with a version record. Other structured fields and relationships are preserved.” |
| 指一下 **Version Control** 新记录。 | “If any referenced record changes before adoption, this draft is blocked and must be regenerated from the latest canonical content.” |

覆盖：US19、US20、US21。不要展示 AI image generation；该功能尚未完成。

## 3:20–3:35 — A 请求编辑 World B

| 中文操作 | 英文讲稿 |
|---|---|
| 回 **World Management**，搜索 `World B`，打开详情，指一下 Visibility `public_collaborate` 和 Role `Viewer`。 | “World B is owned by User B. It uses Public Collaborate, so everyone can view it, but a viewer must request Editor access before changing content.” |
| 点 **Request edit access**。 | “User A is requesting Editor access. Until the owner approves it, this world stays read-only.” |

覆盖：US15、permission request flow。

## 3:35–4:00 — 切到 B，一次处理两种权限

| 中文操作 | 英文讲稿 |
|---|---|
| 切到右边 User B 窗口，点 **Notifications**。 | “Now I’ll switch to User B. There are two different permission actions waiting here.” |
| 接受来自 World A 的 **Co-owner invitation**。 | “First, B accepts A’s invitation and becomes a co-owner of World A.” |
| 批准 User A 对 World B 的 **Editor access request**。 | “Second, B owns World B and approves A’s request for Editor access.” |
| 打开 `World A`，指一下 **Co-owner**，以及可见的 **Settings / Pull Request / Version Control**。 | “As an accepted co-owner, B can manage content, invitations and reviews, so the world no longer depends on only one person.” |

覆盖：US16，以及 invitation/request 两种 permission flow。

## 4:00–4:25 — 切回 A，提交 Editor proposals

| 中文操作 | 英文讲稿 |
|---|---|
| 切回左边窗口，刷新并打开 `World B`，指 Role `Editor`；再指一下没有 member/settings 管理权限。 | “User A is now an Editor of World B. Editors can work on content, but they cannot manage world access or owner settings.” |
| 新建 Location `Shop`，Summary `A new place.`，提交。 | “Creating an entity does not change the live world immediately. It creates a proposal for review.” |
| 编辑 `Alex`，把 Summary 改为 `Updated by User A.`，提交。 | “Edits follow the same review path.” |
| 删除 `Old Place`，提交 deletion proposal。 | “Entity deletion also requires approval, so the live entity remains visible for now.” |

覆盖：US07–US09 的 Editor proposal 部分。

## 4:25–4:55 — 切回 B，Approve 与 Reject

| 中文操作 | 英文讲稿 |
|---|---|
| 切回右边窗口，打开 `World B → Pull Request`。先指 submitter 和 changed fields。 | “The review queue shows who submitted each proposal and exactly what will change.” |
| Approve 创建 `Shop` 的 proposal。 | “I’ll approve the new Location, so it is merged into the live world and recorded in history.” |
| Reject 修改 `Alex` 的 proposal。 | “I’ll reject this edit. Alex stays unchanged, and the submitter receives the decision.” |
| Approve 删除 `Old Place` 的 proposal；回 Entities 快速确认 `Shop` 出现、`Alex` 未改、`Old Place` 消失。 | “The approved deletion is now applied, while the rejected edit was never merged.” |

覆盖：US17、US18，以及 US07–US09 的 approved/rejected merge behaviour。

## 4:55–5:00 — Logout 与收尾

| 中文操作 | 英文讲稿 |
|---|---|
| 在左边 User A 点 **Logout**；如来得及，尝试返回受保护页面，显示 Login。 | “Finally, logging out removes access to protected pages. That completes the main WorldForge workflow.” |

覆盖：US01 logout。

## 最终覆盖结论

- 主流程覆盖 US01–US21。
- **Forum 不在这份 User Story 清单中，所以不要放进五分钟主 Demo。**
- US19–US21 的文本 AI 已实现，应在主 Demo 中展示；AI image generation 尚未完成，不要展示。
- Register 也不是 US01 的 Acceptance Criteria；直接使用预置账号更稳、更省时间。
- 五分钟里无法逐个现场触发所有错误条件。Self-link、duplicate、cross-world 和 missing-name 用界面约束加一句说明即可；核心正向流程、权限流和 approve/reject 必须实际点击。

## 演示数据速查

| 项目 | 值 |
|---|---|
| User A | `User A` |
| User B | `User B` |
| 新 World | `World A` |
| 已有 World | `World B` — Public Collaborate — owned by User B |
| Character | `Alex`, 25, Male, Human, Guide |
| Location | `City` / `Shop` / `Old Place` |
| Custom type | `Item` |
| Custom entity | `Key` — `Opens the city gate.` |
| Relationships | `Alex lives in City`; `City is home to Alex` |

## US01–US21 覆盖检查表（不需要念）

| User Story | Demo 中的证据 |
|---|---|
| US01 | A 登录；最后 Logout 后回到 Login |
| US02 | A 创建 World A，填写 name、description，并成为 Owner |
| US03 | 新 World 自动显示四个 predefined types |
| US04 | Owner 创建 custom type `Item` |
| US05 | Character 与 Location 展示不同 structured fields |
| US06 | `Item` 只含 Name/Summary；说明 Name required |
| US07 | Owner 直接创建 entity；Editor 创建 `Shop` 进入 review |
| US08 | Owner 直接编辑 `Alex`；Editor edit 被 reject、live content 不变 |
| US09 | Owner 删除 `Key`；Editor 删除 `Old Place`，批准前保留、批准后消失 |
| US10 | 创建 directed relationship；说明 self/duplicate/cross-world validation |
| US11 | `Alex` 详情显示 incoming/outgoing、label、source、target |
| US12 | Edit relationship 后 graph 更新；Remove link 后 entities 保留 |
| US13 | Graph 展示 type colours、direction、labels 和两条反向 link |
| US14 | Pan、zoom、drag、fit、select node/edge |
| US15 | 搜索 `Alex` 与 `World B` |
| US16 | B 接受 Co-owner invitation 后看到 content/access/review management |
| US17 | B 在 Pull Request 看到 submitter 和 changed fields |
| US18 | B approve create/delete、reject edit，并检查 merge/history 结果 |
| US19 | A 基于 Alex/City 生成 context-aware streamed draft，canonical content 暂不改变 |
| US20 | A 检查 destination/name/summary 后保存；保留其他 fields/relationships 并写入 version |
| US21 | 展示 references，并说明 references 改变或删除后必须 regenerate 才能 adopt |
