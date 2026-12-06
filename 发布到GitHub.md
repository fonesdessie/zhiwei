# 这份项目应该上传哪些文件？

只上传本文件所在的「知维-独立部署版」项目。它已经是独立的 Git 仓库，不需要上传外层的工作区、其他研究资料或旧版本。

仓库按已确认的方案设为 **Private（私有）**。私有代码仓库可以部署成公开访问的网站；同学和评委打开产品网址，不需要获得代码仓库权限。

## 保留并上传

| 路径 | 为什么需要 |
| --- | --- |
| `public/` | 完整网页，包含 3D 模型、动画影片、图片和本地 Three.js 库 |
| `lib/`、`server.mjs` | 知乎 AI、登录、检索和独立服务器 |
| `drizzle/` | 初始化服务器会话和试用次数数据库的结构 |
| `scripts/`、`tests/` | 语法、发布检查与功能验证 |
| `package.json`、`.node-version` | 运行版本和启动命令 |
| `render.yaml` | Render 免费服务配置 |
| `Dockerfile`、`.dockerignore` | 以后迁移到其他云平台时使用 |
| `.gitignore`、`.gitattributes` | 排除私密文件，保留跨系统文件格式 |
| `.env.example` | 只有变量名的空白配置示例，可以上传 |
| `README.md`、本说明 | 启动方式、功能边界和部署步骤 |

`public/assets/CREDITS.md`、`public/assets/CarConcept-LICENSE.md` 和 `public/vendor/THREE-LICENSE.txt` 需要一起保留，用来说明模型与库的来源和许可。

## 不上传

| 文件或目录 | 处理方式 |
| --- | --- |
| `.env`、其他 `.env` 配置副本 | 真实密钥只在本机或 Render 后台填写 |
| `data/`、`*.sqlite`、`*.db` | 会话与调用次数的运行数据，服务器自动生成 |
| `outputs/` | 检查截图等临时结果 |
| `node_modules/` | 本项目没有第三方 npm 依赖，不需要上传 |
| `.git/` | 由 Git 自己管理，不通过网页上传 |
| ZIP 压缩包、日志、私钥文件 | 不属于应用源码 |

`.gitignore` 已设置好这些排除规则。**私有仓库也不放真实 App Key、Access Secret、密码或授权 Token。**

## 上传前确认

在此目录中运行：

```powershell
npm run check
npm test
npm run check:publish
```

发布检查只显示文件名与结果，不输出密钥内容。它会阻止常见配置文件、数据库和疑似内嵌知乎密钥进入提交；仍应只提交本项目需要的文件。

## 使用 Git 发布

本地代码已经提交到 `codex/render-deploy` 分支。连接 GitHub 并创建私有仓库后，将该仓库设为远程地址，再推送这一分支。Render 部署时也选择同一分支。

如果通过 GitHub 网页手动上传，请先解压项目包，再按原来的目录结构上传文件。不要只把一个 ZIP 放进仓库，否则 Render 找不到根目录的 `package.json` 与 `server.mjs`。

## 网站部署与登录

Render 使用同一个私有仓库创建免费 Web Service，启动命令 `npm start`。App Key 和 Access Secret 填在 Render 的服务端环境变量中。

等 Render 实际生成网址后，再把知乎赛事后台的回调地址更新为 `https://实际域名/auth/zhihu/callback`。本机地址和之前的 ChatGPT Sites 地址不再作为新的公网登录回调。

GitHub 登录、第三方授权、验证码和双重验证需要账号本人完成。完成授权后，助手可以继续创建仓库、推送已整理的源码并检查部署。
