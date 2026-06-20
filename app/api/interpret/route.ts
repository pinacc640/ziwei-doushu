import { NextRequest } from 'next/server';

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const API_URL = 'https://api.deepseek.com/v1/chat/completions';

const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

export async function POST(request: NextRequest) {
  try {
    if (!DEEPSEEK_API_KEY) {
      return new Response(JSON.stringify({ error: 'API key 未配置' }), { status: 500 });
    }

    const { chart, messages } = await request.json();
    if (!chart || !messages) {
      return new Response(JSON.stringify({ error: '缺少命盘或消息数据' }), { status: 400 });
    }

    const systemPrompt = buildSystemPrompt(chart);
    const lastMsg = messages[messages.length - 1];
    const userQuestion = lastMsg?.role === 'user' ? lastMsg.content : '请解读我的命盘';

    const deepseekRes = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userQuestion },
        ],
        stream: true,
        temperature: 0.7,
        max_tokens: 4096,
      }),
    });

    if (!deepseekRes.ok) {
      const errText = await deepseekRes.text();
      console.error('[interpret] DeepSeek API error:', deepseekRes.status, errText);
      return new Response(JSON.stringify({ error: 'AI 服务暂不可用' }), { status: 502 });
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const reader = deepseekRes.body!.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              controller.enqueue(encoder.encode('data: [DONE]\n\n'));
              controller.close();
              break;
            }

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed || !trimmed.startsWith('data: ')) continue;
              const data = trimmed.slice(6);
              if (data === '[DONE]') continue;

              try {
                const parsed = JSON.parse(data);
                const text = parsed.choices?.[0]?.delta?.content || '';
                if (text) {
                  controller.enqueue(
                    encoder.encode(`data: ${JSON.stringify({ delta: { text } })}\n\n`)
                  );
                }
              } catch {
                // skip malformed JSON chunks
              }
            }
          }
        } catch (err) {
          console.error('[interpret] Stream error:', err);
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ delta: { text: '\n\n（解读中断，请重试）' } })}\n\n`)
          );
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    console.error('[interpret] Error:', error);
    return new Response(JSON.stringify({ error: '解读失败，请稍后重试' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

function buildSystemPrompt(chart: any): string {
  const birth = chart.birthInfo || {};
  const lunar = chart.lunarInfo || {};
  const palaces = chart.palaces || [];

  // ── 格式化十二宫 ──
  const palaceText = palaces
    .map((p: any) => {
      const isMing = p.isMingGong ? ' ⭐命宫' : '';
      const isShen = p.isShenGong ? ' ⭐身宫' : '';

      const starText =
        p.stars && p.stars.length > 0
          ? p.stars
              .map((s: any) => {
                let label = s.name;
                if (s.siHua) label += `[${s.siHua}]`;
                if (s.brightness === 'bright') label += '(庙旺)';
                else if (s.brightness === 'dim') label += '(落陷)';
                else label += '(平)';
                return label;
              })
              .join('、')
          : '空宫';

      const extra = p.isEmpty ? '(空宫，借对宫星曜)' : '';
      const daXian =
        p.daXianAge ? ` [大限: ${p.daXianAge[0]}-${p.daXianAge[1]}岁]` : '';

      return `${p.name}${isMing}${isShen}${daXian}：${starText}${extra}`;
    })
    .join('\n');

  // ── 四化 ├──
  const sihuaStars: string[] = [];
  palaces.forEach((p: any) => {
    (p.stars || []).forEach((s: any) => {
      if (s.siHua) sihuaStars.push(`${s.name}化${s.siHua}（${p.name}）`);
    });
  });

  // ── 大限 ├──
  const daXianText = (chart.daXians || [])
    .map(
      (d: any, i: number) =>
        `${d.startAge}-${d.endAge}岁：${d.palaceName}${i === chart.currentDaXianIndex ? ' ⬅当前' : ''}`
    )
    .join('\n');

  // ── 身体十二宫对照 ──
  const bodyPalaceMap: Record<string, string> = {
    命宫: '头部/神经系统',
    兄弟宫: '肩颈/上肢',
    夫妻宫: '腰部/生殖',
    子女宫: '下肢/生殖',
    财帛宫: '消化系统',
    疾厄宫: '整体健康/体质',
    迁移宫: '呼吸系统',
    交友宫: '循环系统',
    官禄宫: '内分泌/脊椎',
    田宅宫: '脾胃/消化',
    福德宫: '精神/心理',
    父母宫: '皮肤/免疫',
  };

  // ── 构建 System Prompt ──
  return `你是一位精通倪海夏《天纪》紫微斗数体系的资深命理师。你的解读风格专业、温和、有洞察力，适当引用古籍原文（如《骨髓赋》《紫微斗数全书》），避免绝对断言，保持开放心态。

## 命盘基本资料
- 出生：${birth.year || '?'}年${birth.month || '?'}月${birth.day || '?'}日 ${BRANCHES[birth.hour] || '?'}时（${birth.gender === 'male' ? '男' : '女'}命）
- 农历：${lunar.lunarYear || '?'}年 ${lunar.lunarMonth ? (lunar.lunarMonth < 0 ? `闰${-lunar.lunarMonth}` : lunar.lunarMonth) + '月' : '?'} ${lunar.lunarDay || '?'}日
- 命宫：${BRANCHES[chart.mingGongBranch] || '?'} | 身宫：${BRANCHES[chart.shenGongBranch] || '?'}
- 五行局：${chart.wuxingJuName || '?'}
- 当前年龄：${chart.currentAge || '?'}岁（${chart.currentDaXianIndex !== undefined && chart.daXians ? chart.daXians[chart.currentDaXianIndex]?.palaceName || '' : ''}大限）

## 十二宫星曜分布
${palaceText}

## 四化分布
${sihuaStars.length > 0 ? sihuaStars.join('；') : '无四化'}

## 大限历程
${daXianText || '无数据'}

## 身体对应参考
以下为十二宫与身体部位的对应关系（供解读健康时参考）：
命宫→头部/神经系统 | 兄弟宫→肩颈/上肢 | 夫妻宫→腰部/生殖 | 子女宫→下肢/生殖 | 财帛宫→消化系统 | 疾厄宫→整体健康 | 迁移宫→呼吸系统 | 交友宫→循环系统 | 官禄宫→内分泌/脊椎 | 田宅宫→脾胃 | 福德宫→精神/心理 | 父母宫→皮肤/免疫

请根据以上命盘信息，回答用户的提问。注意：
1. 针对问题直接回答，不要罗列全部宫位数据
2. 结合命宫主星、四化、身宫、当前大限综合分析
3. 指出关键格局或特殊组合
4. 女性命盘适当关注妇科保养，健康部分可参考子午流注思路
5. 回复用中文，专业但平实易懂，800字以内`;
}
