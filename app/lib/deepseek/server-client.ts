import OpenAI from 'openai';

// 确保只在服务器端运行
if (typeof window !== 'undefined') {
    throw new Error('此文件只能在服务器端使用');
}

const apiKey = process.env.DEEPSEEK_API_KEY;

if (!apiKey) {
    throw new Error(`
    DEEPSEEK_API_KEY 未配置！
    
    请检查：
    1. .env.local 文件是否存在
    2. 是否包含 DEEPSEEK_API_KEY
    3. 是否重启了开发服务器
  `);
}
debugger

export const deepseek = new OpenAI({
    apiKey: apiKey,
    baseURL: process.env.DEEPSEEK_API_BASE || 'https://api.deepseek.com',
});

export default deepseek;