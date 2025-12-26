import { OpenAI } from 'openai';

// 多模型配置
export const MODELS = {
    'deepseek-chat': {
        id: 'deepseek-chat',
        name: 'DeepSeek Chat',
        description: '通用对话模型',
        maxTokens: 8192,
        contextWindow: 32768,
    },
    'deepseek-coder': {
        id: 'deepseek-coder',
        name: 'DeepSeek Coder',
        description: '编程专用模型',
        maxTokens: 16384,
        contextWindow: 32768,
    },
    'deepseek-reasoner': {
        id: 'deepseek-reasoner',
        name: 'DeepSeek Reasoner',
        description: '推理专用模型',
        maxTokens: 8192,
        contextWindow: 32768,
    },
    // 国内其他可用模型
    'qwen-max': {
        id: 'qwen-max',
        name: '通义千问 Max',
        provider: 'aliyun',
    },
    'glm-4': {
        id: 'glm-4',
        name: '智谱GLM-4',
        provider: 'zhipu',
    },
};

// 备用API客户端（如OpenRouter）
export const getFallbackClient = () => {
    return new OpenAI({
        apiKey: process.env.OPENROUTER_API_KEY,
        baseURL: process.env.OPENROUTER_API_BASE,
        defaultHeaders: {
            'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
            'X-Title': 'DeepSeek Chat App',
        },
    });
};