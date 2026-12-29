// =========================================================================
// Digital AI - Vercel Serverless Function (api/chat.js)
// المسار على GitHub: api/chat.js
// يتم استدعاؤه تلقائياً من index.html عبر الرابط: /api/chat
// =========================================================================

export default async function handler(req, res) {
    // السماح بطلبات POST فقط
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed - استخدم POST فقط' });
    }

    try {
        const { prompt } = req.body || {};

        if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
            return res.status(400).json({ error: 'يرجى إرسال نص رسالة صالح.' });
        }

        // قراءة المفتاح من إعدادات Vercel (Environment Variables)
        const apiKey = process.env.GEMINI_API_KEY;
        const model = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
        const systemPrompt = process.env.SYSTEM_PROMPT ||
            'أنت ديجيتال AI (Digital AI)، مساعد ذكي وعصري باللغة العربية. ردودك مفيدة، دقيقة، ومختصرة.';

        if (!apiKey) {
            return res.status(500).json({
                error: 'مفتاح GEMINI_API_KEY غير موجود في Environment Variables داخل Vercel.'
            });
        }

        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt.trim() }] }],
                systemInstruction: {
                    parts: [{ text: systemPrompt }]
                }
            })
        });

        const data = await response.json();

        if (!response.ok) {
            return res.status(response.status).json({
                error: data?.error?.message || `HTTP ${response.status}`
            });
        }

        const aiText = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'عذراً، لم أتمكن من الحصول على رد.';
        return res.status(200).json({ reply: aiText });

    } catch (error) {
        console.error('Vercel API Error:', error);
        return res.status(500).json({ error: 'حدث خطأ داخلي في السيرفر.' });
    }
}
