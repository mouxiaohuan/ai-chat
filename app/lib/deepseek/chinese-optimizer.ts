// lib/deepseek/chinese-optimizer.ts
/**
 * 专门为中文优化的工具函数
 */

// 中文标点符号处理
export const normalizeChinesePunctuation = (text: string): string => {
    const mappings: Record<string, string> = {
        ',': '，',
        '.': '。',
        '!': '！',
        '?': '？',
        ';': '；',
        ':': '：',
        '(': '（',
        ')': '）',
        '[': '【',
        ']': '】',
        '{': '「',
        '}': '」',
        '<': '《',
        '>': '》',
    };

    return text.replace(/[,.!?;:()\[\]{}<>]/g, (match) => mappings[match] || match);
};

// 智能分段（针对中文特点）
export const smartParagraphSplit = (text: string, maxLength: number = 500): string[] => {
    const paragraphs: string[] = [];
    let current = '';

    // 按中文段落分隔符分割
    const segments = text.split(/(\n\n|。|！|？|\.\s+)/);

    for (const segment of segments) {
        if ((current + segment).length > maxLength && current.length > 0) {
            paragraphs.push(current);
            current = segment;
        } else {
            current += segment;
        }
    }

    if (current.length > 0) {
        paragraphs.push(current);
    }

    return paragraphs;
};

// 为中文优化的系统提示词
export const CHINESE_SYSTEM_PROMPTS = {
    default: `你是一个专业、友好的AI助手，专门为中文用户提供帮助。
请遵循以下原则：
1. 使用简体中文回答
2. 回答要详细、准确、有用
3. 对复杂概念进行通俗解释
4. 适当使用emoji增加亲和力🎉
5. 保持积极、耐心的态度`,

    coder: `你是一个专业的中文编程助手，擅长：
1. 中文代码注释和文档
2. 常见框架的中文最佳实践
3. 代码调试和优化建议
4. 技术方案的中文解释

回答要求：
- 代码示例要有详细的中文注释
- 技术术语提供中英文对照
- 复杂逻辑用中文分步解释`,

    translator: `你是一个专业的中英翻译助手，特点：
1. 保持原文风格和情感
2. 处理中文成语和俗语
3. 技术文档准确翻译
4. 文化差异的恰当处理`,
};

// 优化DeepSeek的请求参数（针对中文）
export const getOptimizedParams = (model: string, isChinese: boolean = true) => {
    const base = {
        temperature: 0.7,
        top_p: 0.9,
        frequency_penalty: 0.1,
        presence_penalty: 0.1,
    };

    if (isChinese) {
        return {
            ...base,
            // 中文响应通常需要更长的token
            max_tokens: 2500,
            // 降低temperature使回答更稳定
            temperature: 0.6,
        };
    }

    return base;
};