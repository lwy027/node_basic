/*
 * @Author: liweiye 2759536538@qq.com
 * @Date: 2026-06-08
 * @Description: 使用 deepseek-reasoner 模型进行流式推理打印
 */
import { config } from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

// 获取当前文件的目录
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 项目根目录就是 src 的上级目录
const envPath = join(__dirname, "..", ".env");

config({ path: envPath });

import OpenAI from "openai";

// 初始化 OpenAI 客户端，配置 DeepSeek API
const client = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com",
});

async function main() {
  try {
    // 创建流式聊天完成请求，使用 deepseek-reasoner 模型
    const stream = await client.chat.completions.create({
      model: "deepseek-reasoner",
      messages: [
        { role: "user", content: "天空为什么是蓝色的" },
      ],
      stream: true,
    });

    // 先收集并打印推理过程（reasoning_content）
    console.log("=== 推理过程 (Reason) ===\n");
    let isReasoning = true;

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;

      // 推理过程：delta.reasoning_content
      const reasoningContent = delta?.reasoning_content || "";
      // 模型回复：delta.content
      const content = delta?.content || "";

      // 当首次出现 content 时，说明推理结束，开始输出回答
      if (isReasoning && content) {
        isReasoning = false;
        console.log("\n\n=== 回答内容 (Content) ===\n");
      }

      if (isReasoning && reasoningContent) {
        process.stdout.write(reasoningContent);
      } else if (!isReasoning && content) {
        process.stdout.write(content);
      }
    }

    // 输出完成后换行
    console.log("\n");
  } catch (error) {
    console.error("请求失败:", error.message);
  }
}

main();
