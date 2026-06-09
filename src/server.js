/*
 * @Author: liweiye 2759536538@qq.com
 * @Date: 2026-06-09
 * @Description: AI 对话服务 - 注册 /ai/chat 路由，流式调用 DeepSeek API
 */
import { config } from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import http from "http";
import fs from "fs";
import OpenAI from "openai";

// 项目根目录
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, "..");

// 加载 .env 环境变量
config({ path: join(rootDir, ".env") });

// 初始化 DeepSeek API 客户端
const client = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com",
});

const PORT = 3000;

// 创建 HTTP 服务
const server = http.createServer(async (req, res) => {
  // 设置 CORS 头，允许跨域
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  // 处理 OPTIONS 预检请求
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);

  // 首页 - 返回前端聊天页面
  if (req.method === "GET" && url.pathname === "/") {
    const htmlPath = join(__dirname, "..", "public", "index.html");
    try {
      const html = fs.readFileSync(htmlPath, "utf-8");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("页面未找到");
    }
    return;
  }

  // /ai/chat 路由 - 处理对话请求，流式返回
  if (req.method === "POST" && url.pathname === "/ai/chat") {
    try {
      // 解析请求体
      const body = await parseBody(req);
      const { message } = JSON.parse(body);

      if (!message) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "缺少 message 参数" }));
        return;
      }

      // 设置流式响应头
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no", // 禁用 nginx 缓冲
      });

      // 调用 DeepSeek API，流式返回
      const stream = await client.chat.completions.create({
        model: "deepseek-chat",
        messages: [
          { role: "system", content: "你是一个有帮助的AI助手。" },
          { role: "user", content: message },
        ],
        stream: true,
      });

      // 逐块将内容推送给前端
      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          // 使用 SSE 格式发送数据
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      // 发送结束标记
      res.write("data: [DONE]\n\n");
      res.end();
    } catch (error) {
      console.error("请求失败:", error.message);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "服务器内部错误" }));
      } else {
        res.end();
      }
    }
    return;
  }

  // 其他路由 - 404
  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not Found");
});

// 解析请求体
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
    });
    req.on("end", () => {
      resolve(data);
    });
    req.on("error", reject);
  });
}

server.listen(PORT, () => {
  console.log(`服务已启动: http://localhost:${PORT}`);
});
