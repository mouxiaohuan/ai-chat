import { MODELS } from '@/lib/deepseek/client';
import { NextRequest, NextResponse } from 'next/server';




// 动态导入，避免在浏览器端执行
async function getDeepSeekClient() {
    // 动态导入服务器端客户端
    const { deepseek } = await import('@/lib/deepseek/server-client');
    return deepseek;
}


// 使用Edge Runtime以获得最佳性能
export const runtime = 'edge';
export const maxDuration = 60; // 最大60秒

export async function POST(req: NextRequest) {
    try {
        const { messages, model = 'deepseek-chat', stream = true } = await req.json();
        const deepseek = await getDeepSeekClient();
        // 验证模型
        const selectedModel = MODELS[model as keyof typeof MODELS]?.id || 'deepseek-chat';
        // 转换消息格式（DeepSeek兼容OpenAI格式）
        const formattedMessages = messages.map((msg: { role: string; content: string }) => ({
            role: msg.role,
            content: msg.content,
        }));
        // DeepSeek特定参数（参考官方文档）
        const params: any = {
            model: selectedModel,
            messages: formattedMessages,
            stream,
            temperature: 0.7,
            max_tokens: 2000,
            // DeepSeek特有参数
            frequency_penalty: 0.1,
            presence_penalty: 0.1,
            top_p: 0.9,
        };

        // 添加logprobs（如果需要获取置信度）
        if (selectedModel.includes('reasoner')) {
            params.logprobs = true;
            params.top_logprobs = 5;
        }

        // 流式响应
        if (stream) {

            const response = await deepseek.chat.completions.create(params);

            // 创建ReadableStream
            const encoder = new TextEncoder();
            const stream = new ReadableStream({
                async start(controller) {
                    try {
                        // 使用for await迭代流
                        if (Symbol.asyncIterator in response) {
                            for await (const chunk of response as any) {
                                const content = chunk.choices[0]?.delta?.content || '';
                                if (content) {
                                    controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
                                }

                                // 检查是否结束
                                if (chunk.choices[0]?.finish_reason) {
                                    controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
                                    break;
                                }
                            }
                        }
                    } catch (error) {
                        console.error('Stream error:', error);
                        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: '流式响应中断' })}\n\n`));
                    } finally {
                        controller.close();
                    }
                },
            });

            return new Response(stream, {
                headers: {
                    'Content-Type': 'text/event-stream',
                    'Cache-Control': 'no-cache',
                    'Connection': 'keep-alive',
                    'X-Accel-Buffering': 'no', // 禁用Nginx缓冲
                },
            });
        } else {
            // 非流式响应
            const response = await deepseek.chat.completions.create({
                ...params,
                stream: false,
            });

            return NextResponse.json({
                content: response.choices[0]?.message?.content,
                usage: response.usage,
                model: response.model,
            });
        }
    } catch (error: any) {

        console.error('DeepSeek API Error:', error);

        // 详细的错误处理
        let status = 500;
        let message = '服务器内部错误';

        if (error.status === 429) {
            status = 429;
            message = '请求过于频繁，请稍后重试';
        } else if (error.status === 401) {
            status = 401;
            message = 'API密钥无效或已过期';
        } else if (error.message?.includes('network')) {
            message = '网络连接失败，请检查网络设置';
        } else if (error.message?.includes('timeout')) {
            message = '请求超时，请稍后重试';
        }

        return NextResponse.json(
            {
                error: message,
                details: process.env.NODE_ENV === 'development' ? error.message : undefined
            },
            { status }
        );
    }
}