// app/components/Chat/DeepSeekChat.tsx
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Bot, User, Loader2, Sparkles, Zap, Code, Globe } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { MODELS } from '@/lib/deepseek/client';
import { CHINESE_SYSTEM_PROMPTS } from '@/lib/deepseek/chinese-optimizer';

type Message = {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: Date;
    model?: string;
    thinking?: string; // DeepSeek的思考过程
};

type ChatMode = 'general' | 'code' | 'creative' | 'academic';

export default function DeepSeekChat() {
    const [messages, setMessages] = useState<Message[]>([
        {
            id: '1',
            role: 'assistant',
            content: '你好！我是DeepSeek助手，很高兴为你服务！有什么问题尽管问我吧～ 😊',
            timestamp: new Date(),
            model: 'deepseek-chat',
        },
    ]);

    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [selectedModel, setSelectedModel] = useState('deepseek-chat');
    const [chatMode, setChatMode] = useState<ChatMode>('general');
    const [showThinking, setShowThinking] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    // 自动滚动到底部
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // 自动聚焦输入框
    useEffect(() => {
        if (!isLoading) {
            inputRef.current?.focus();
        }
    }, [isLoading]);

    // 获取当前模式的系统提示词
    const getSystemPrompt = useCallback(() => {
        const modePrompts: Record<ChatMode, string> = {
            general: CHINESE_SYSTEM_PROMPTS.default,
            code: CHINESE_SYSTEM_PROMPTS.coder,
            creative: `你是一个充满创意的助手，擅长：
                        1. 故事创作和情节设计
                        2. 诗歌和散文写作
                        3. 创意头脑风暴
                        4. 艺术灵感启发

                        请发挥你的创意，让回答充满想象力！`,
            academic: `你是一个学术研究助手，特点：
                        1. 严谨的学术态度
                        2. 准确的文献引用格式
                        3. 研究方法的建议
                        4. 论文写作指导

                        请保持专业、严谨的回答风格。`,
        };

        return modePrompts[chatMode];
    }, [chatMode]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMessage: Message = {
            id: Date.now().toString(),
            role: 'user',
            content: input,
            timestamp: new Date(),
        };

        // 添加用户消息
        setMessages((prev) => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        // 添加系统提示词
        const systemMessage: Message = {
            id: 'system-' + Date.now(),
            role: 'system',
            content: getSystemPrompt(),
            timestamp: new Date(),
        };

        // 添加正在思考的占位消息
        const thinkingMessage: Message = {
            id: 'thinking-' + Date.now(),
            role: 'assistant',
            content: '',
            timestamp: new Date(),
            model: selectedModel,
        };

        setMessages((prev) => [...prev, systemMessage, thinkingMessage]);

        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    messages: [
                        { role: 'system', content: getSystemPrompt() },
                        ...messages
                            .filter(m => m.role !== 'system')
                            .map(({ role, content }) => ({ role, content })),
                        { role: 'user', content: input },
                    ],
                    model: selectedModel,
                    stream: true,
                }),
            });

            if (!response.ok) {
                const error = await response.json().catch(() => ({}));
                throw new Error(error.error || `HTTP ${response.status}`);
            }

            const reader = response.body?.getReader();
            if (!reader) throw new Error('无法读取响应流');

            const decoder = new TextDecoder();
            let accumulatedContent = '';
            let accumulatedThinking = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value);
                const lines = chunk.split('\n\n');

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        const data = line.slice(6);

                        if (data === '[DONE]') break;

                        try {
                            const parsed = JSON.parse(data);

                            // 处理思考过程（如果模型支持）
                            if (parsed.thinking) {
                                accumulatedThinking += parsed.thinking;
                            }

                            // 处理内容
                            if (parsed.content) {
                                accumulatedContent += parsed.content;

                                setMessages((prev) => {
                                    const newMessages = [...prev];
                                    const lastMessage = newMessages[newMessages.length - 1];

                                    if (lastMessage.role === 'assistant') {
                                        lastMessage.content = accumulatedContent;
                                        if (accumulatedThinking) {
                                            lastMessage.thinking = accumulatedThinking;
                                        }
                                    }

                                    return newMessages;
                                });
                            }
                        } catch (e) {
                            // 忽略解析错误
                        }
                    }
                }
            }
        } catch (error: unknown) {
            console.error('请求失败:', error);

            setMessages((prev) => {
                const newMessages = [...prev];
                // 移除正在思考的消息
                newMessages.pop();

                // 添加错误消息
                newMessages.push({
                    id: 'error-' + Date.now(),
                    role: 'assistant',
                    content: `抱歉，请求失败：${error instanceof Error ? error.message : String(error)}\n\n请检查网络连接或稍后重试。`,
                    timestamp: new Date(),
                });

                return newMessages;
            });
        } finally {
            setIsLoading(false);
        }
    };

    // 快捷输入示例
    const quickPrompts = [
        { text: '帮我写一个React组件', icon: <Code className="w-4 h-4" />, mode: 'code' as ChatMode },
        { text: '解释量子计算', icon: <Sparkles className="w-4 h-4" />, mode: 'academic' as ChatMode },
        { text: '写一首关于春天的诗', icon: <Zap className="w-4 h-4" />, mode: 'creative' as ChatMode },
        { text: '翻译这段英文', icon: <Globe className="w-4 h-4" />, mode: 'general' as ChatMode },
    ];

    const handleQuickPrompt = (prompt: string, mode: ChatMode) => {
        setChatMode(mode);
        setInput(prompt);
        inputRef.current?.focus();
    };

    return (
        <div className="flex flex-col h-screen bg-gradient-to-br from-blue-50 to-indigo-50">
            {/* 顶部工具栏 */}
            <div className="p-4 border-b bg-white/80 backdrop-blur-sm">
                <div className="max-w-6xl mx-auto flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                    <div className="flex-1">
                        <h1 className="text-2xl font-bold text-gray-800">DeepSeek智能助手</h1>
                        <p className="text-sm text-gray-600">支持128K上下文 · 完全免费 · 中文优化</p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {/* 模型选择 */}
                        <select
                            value={selectedModel}
                            onChange={(e) => setSelectedModel(e.target.value)}
                            className="px-4 py-2 border rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                            {Object.entries(MODELS).map(([key, model]) => (
                                <option key={key} value={key}>
                                    {model.name}
                                </option>
                            ))}
                        </select>

                        {/* 聊天模式 */}
                        <div className="flex gap-1">
                            {(['general', 'code', 'creative', 'academic'] as ChatMode[]).map((mode) => (
                                <button
                                    key={mode}
                                    onClick={() => setChatMode(mode)}
                                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${chatMode === mode
                                        ? 'bg-blue-500 text-white'
                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                        }`}
                                >
                                    {mode === 'general' ? '通用' :
                                        mode === 'code' ? '编程' :
                                            mode === 'creative' ? '创意' : '学术'}
                                </button>
                            ))}
                        </div>

                        {/* 思考过程开关 */}
                        {selectedModel.includes('reasoner') && (
                            <label className="flex items-center gap-2 px-3 py-2 bg-gray-100 rounded-lg">
                                <input
                                    type="checkbox"
                                    checked={showThinking}
                                    onChange={(e) => setShowThinking(e.target.checked)}
                                    className="rounded"
                                />
                                <span className="text-sm">显示思考过程</span>
                            </label>
                        )}
                    </div>
                </div>
            </div>

            {/* 快捷提示区 */}
            {messages.length <= 2 && (
                <div className="p-4 border-b bg-white/50">
                    <div className="max-w-4xl mx-auto">
                        <h3 className="text-sm font-medium text-gray-700 mb-2">试试这些提问：</h3>
                        <div className="flex flex-wrap gap-2">
                            {quickPrompts.map((prompt, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => handleQuickPrompt(prompt.text, prompt.mode)}
                                    className="flex items-center gap-2 px-4 py-2 bg-white border rounded-full hover:bg-gray-50 transition-colors text-sm"
                                >
                                    {prompt.icon}
                                    {prompt.text}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* 消息区域 */}
            <div className="flex-1 overflow-y-auto p-4">
                <div className="max-w-4xl mx-auto space-y-6">
                    {messages
                        .filter(msg => msg.role !== 'system')
                        .map((message) => (
                            <div
                                key={message.id}
                                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                            >
                                <div
                                    className={`max-w-3/4 rounded-2xl p-4 ${message.role === 'user'
                                        ? 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-br-none'
                                        : 'bg-white text-gray-800 shadow-lg rounded-bl-none border border-gray-100'
                                        }`}
                                >
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-2">
                                            {message.role === 'assistant' ? (
                                                <div className="flex items-center gap-2">
                                                    <div className="p-1 bg-gradient-to-r from-green-400 to-blue-500 rounded-lg">
                                                        <Bot className="w-4 h-4 text-white" />
                                                    </div>
                                                    <span className="font-medium">DeepSeek助手</span>
                                                    {message.model && (
                                                        <span className="text-xs px-2 py-0.5 bg-gray-100 rounded">
                                                            {MODELS[message.model as keyof typeof MODELS]?.name || message.model}
                                                        </span>
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <div className="p-1 bg-gradient-to-r from-purple-400 to-pink-500 rounded-lg">
                                                        <User className="w-4 h-4 text-white" />
                                                    </div>
                                                    <span className="font-medium">我</span>
                                                </div>
                                            )}
                                        </div>
                                        <span className="text-xs opacity-70">
                                            {message.timestamp.toLocaleTimeString('zh-CN', {
                                                hour: '2-digit',
                                                minute: '2-digit',
                                            })}
                                        </span>
                                    </div>

                                    {/* 思考过程（如果启用） */}
                                    {showThinking && message.thinking && (
                                        <div className="mb-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                                            <div className="text-xs text-gray-500 mb-1 font-medium">思考过程：</div>
                                            <div className="text-sm text-gray-700 whitespace-pre-wrap">
                                                {message.thinking}
                                            </div>
                                        </div>
                                    )}

                                    {/* 消息内容 */}
                                    <div className="prose prose-sm max-w-none">
                                        {message.role === 'assistant' ? (
                                            <ReactMarkdown
                                                remarkPlugins={[remarkGfm]}
                                                components={{
                                                    code({ className, children, ...props }) {
                                                        const match = /language-(\w+)/.exec(className || '');
                                                        return match ? (
                                                            <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto">
                                                                <code className={className} {...props}>
                                                                    {children}
                                                                </code>
                                                            </pre>
                                                        ) : (
                                                            <code className="bg-gray-100 px-1.5 py-0.5 rounded text-sm" {...props}>
                                                                {children}
                                                            </code>
                                                        );
                                                    },
                                                }}
                                            >
                                                {message.content}
                                            </ReactMarkdown>
                                        ) : (
                                            <div className="whitespace-pre-wrap">{message.content}</div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}

                    {isLoading && (
                        <div className="flex justify-start">
                            <div className="bg-white rounded-2xl p-4 shadow-lg rounded-bl-none border border-gray-100">
                                <div className="flex items-center gap-3">
                                    <div className="p-1 bg-gradient-to-r from-green-400 to-blue-500 rounded-lg">
                                        <Bot className="w-4 h-4 text-white" />
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                                    </div>
                                    <span className="text-sm text-gray-500">正在思考中...</span>
                                </div>
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>
            </div>

            {/* 输入区域 */}
            <div className="p-4 border-t bg-white/80 backdrop-blur-sm sticky bottom-0">
                <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
                    <div className="relative">
                        <textarea
                            ref={inputRef}
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder={`输入你的问题...（当前模式：${chatMode === 'general' ? '通用' :
                                chatMode === 'code' ? '编程' :
                                    chatMode === 'creative' ? '创意' : '学术'
                                }）`}
                            className="w-full p-4 pr-14 border-2 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none transition-all"
                            rows={3}
                            disabled={isLoading}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSubmit(e);
                                }
                            }}
                        />

                        <div className="absolute right-4 bottom-4 flex items-center gap-2">
                            <span className="text-xs text-gray-500">
                                {input.length}/4000
                            </span>

                            <button
                                type="submit"
                                disabled={isLoading || !input.trim()}
                                className="p-2 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-full hover:from-blue-600 hover:to-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
                            >
                                {isLoading ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                ) : (
                                    <Send className="w-5 h-5" />
                                )}
                            </button>
                        </div>
                    </div>

                    <div className="flex justify-between items-center mt-3 text-xs text-gray-500">
                        <div className="flex gap-4">
                            <span>🚀 支持128K长上下文</span>
                            <span>🎯 中文深度优化</span>
                            <span>💫 完全免费使用</span>
                        </div>
                        <div>
                            <span>Shift + Enter 换行，Enter 发送</span>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
}
