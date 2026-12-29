/**
 * ============================================================
 * Digital AI - Secure Backend Server (server.js)
 * يحمي مفتاح Gemini API بعيداً عن المتصفح والمخترقين
 * متوافق مع Node.js (Express) أو يمكن تحويله بسهولة لـ Vercel API
 * ============================================================
 */

const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// 1. حماية ضد إغراق السيرفر بالطلبات (Rate Limiting)
const requestCounts = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // دقيقة واحدة
const MAX_REQUESTS_PER_WINDOW = 20; // أقصى عدد طلبات للمستخدم في الدقيقة

function rateLimiter(req, res, next) {
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const userData = requestCounts.get(ip) || { count: 0, startTime: now };

    if (now - userData.startTime > RATE_LIMIT_WINDOW_MS) {
        userData.count = 1;
        userData.startTime = now;
    } else {
        userData.count += 1;
    }

    requestCounts.set(ip, userData);

    if (userData.count > MAX_REQUESTS_PER_WINDOW) {
        return res.status(429).json({
            error: 'تم تجاوز الحد المسموح من الطلبات، يرجى الانتظار دقيقة والمحاولة مرة أخرى.'
        });
    }
    next();
}

// 2. السماح لموقعك فقط بالاتصال بالسيرفر (CORS Protection)
const allowedOrigins = [
    'https://digitalai-blush.vercel.app',
    'http://localhost:3000',
    'http://127.0.0.1:5500'
];

app.use(cors({
    origin: function (origin, callback) {
        // السماح بالطلبات من النطاقات المحددة أو الطلبات المحلية أثناء الاختبار
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('غير مسموح بالوصول من هذا النطاق (CORS Blocked)'));
        }
    },
    methods: ['POST', 'GET'],
    allowedHeaders: ['Content-Type']
}));

// تحديد أقصى حجم للرسالة لمنع هجمات الذاكرة
app.use(express.json({ limit: '50kb' }));

// 3. نقطة فحص حالة السيرفر
app.get('/', (req, res) => {
    res.json({ status: 'ok', message: 'Digital AI Secure Server is running!' });
});

// 4. نقطة الاتصال الرئيسية الآمنة بالذكاء الاصطناعي
app.post('/api/chat', rateLimiter, async (req, res) => {
    try {
        const { prompt } = req.body;

        // التحقق من صحة المدخلات
        if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
            return res.status(400).json({ error: 'يرجى إرسال نص رسالة صالح.' });
        }

        if (prompt.length > 4000) {
            return res.status(400).json({ error: 'الرسالة طويلة جداً.' });
        }

        // قراءة المفتاح من متغيرات البيئة (Environment Variables) فقط — لا يُكتب في الكود أبداً!
        const apiKey = process.env.GEMINI_API_KEY;
        const model = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
        const systemPrompt = process.env.SYSTEM_PROMPT ||
            'أنت ديجيتال AI (Digital AI)، مساعد ذكي وعصري باللغة العربية. ردودك مفيدة، دقيقة، ومختصرة.';

        if (!apiKey) {
            return res.status(500).json({
                error: 'مفتاح GEMINI_API_KEY غير مضبوط في إعدادات السيرفر (Environment Variables).'
            });
        }

        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

        const payload = {
            contents: [{ parts: [{ text: prompt.trim() }] }],
            systemInstruction: {
                parts: [{ text: systemPrompt }]
            }
        };

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (!response.ok) {
            return res.status(response.status).json({
                error: data?.error?.message || `خطأ من خادم الذكاء الاصطناعي (${response.status})`
            });
        }

        const aiText = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'عذراً، لم أتمكن من الحصول على رد.';
        return res.json({ reply: aiText });

    } catch (error) {
        console.error('Server Error:', error);
        return res.status(500).json({ error: 'حدث خطأ داخلي في السيرفر.' });
    }
});

// تشغيل السيرفر محلياً أو على منصات الاستضافة (Render / Railway / VPS)
app.listen(PORT, () => {
    console.log(`🚀 Digital AI Secure Server running on port ${PORT}`);
});
