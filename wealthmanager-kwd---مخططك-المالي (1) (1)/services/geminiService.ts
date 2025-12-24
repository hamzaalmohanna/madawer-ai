
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const handleApiError = (error: any): string => {
  console.error("Gemini API Error:", error);
  if (error?.message?.includes("RESOURCE_EXHAUSTED") || error?.status === "RESOURCE_EXHAUSTED" || error?.code === 429) {
    return "⚠️ الحصة اليومية للذكاء الاصطناعي اكتملت. يرجى المحاولة لاحقاً.";
  }
  return "عذراً، حدث خطأ فني أثناء التحليل المالي.";
};

export const getFinancialAdvice = async (
  currentPhase: string,
  totalSpent: number,
  dailyLimit: number,
  remainingBudget: number
) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `أنت خبير مالي كويتي ذكي. البيانات الحالية:
      - المرحلة: ${currentPhase}
      - إجمالي الصرف الحر: ${totalSpent.toFixed(3)} د.ك
      - الصرف اليومي المسموح: ${dailyLimit.toFixed(3)} د.ك
      - المتبقي الفعلي: ${remainingBudget.toFixed(3)} د.ك
      
      المطلوب: اكتب نصيحة مالية واحدة مباشرة وقوية باللهجة الكويتية البيضاء.
      شروط الرد:
      1. الرد يجب أن يكون باللغة العربية (اللهجة الكويتية) فقط. ممنوع استخدام الإنجليزية تماماً.
      2. يجب أن تنتهي النصيحة بنقطة وتكون جملة مفيدة كاملة.
      3. لا تذكر أي تعليمات برمجية أو ملاحظات جانبية. فقط النصيحة.`,
      config: {
        temperature: 0.8,
        maxOutputTokens: 800,
      }
    });
    return response.text?.trim() || "واصل إدارة أموالك بحكمة.";
  } catch (error) {
    return handleApiError(error);
  }
};

export const getFinancialForecast = async (data: {
  daysPassed: number,
  daysInMonth: number,
  spentFlexible: number,
  flexibleBudget: number,
  categoriesSummary: string,
  salary: number,
  fixedCommitments: number
}) => {
  try {
    const { daysPassed, daysInMonth, spentFlexible, flexibleBudget, categoriesSummary, salary, fixedCommitments } = data;
    
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `بصفتك المحلل المالي لمنصة WealthManager، قم بتحليل البيانات التالية:
      - المعاش: ${salary.toFixed(3)} د.ك.
      - الالتزامات الثابتة: ${fixedCommitments.toFixed(3)} د.ك.
      - الميزانية المتاحة للصرف: ${flexibleBudget.toFixed(3)} د.ك.
      - ما تم صرفه فعلياً: ${spentFlexible.toFixed(3)} د.ك.
      - الأيام التي مرت: ${daysPassed} من أصل ${daysInMonth}.
      - تفاصيل الميزانيات: ${categoriesSummary}.

      قم بكتابة تقرير مالي كامل باللغة العربية الفصحى البسيطة. يجب أن يظهر التقرير بهذا التنسيق وبمعلومات دقيقة ومكتملة:
      
      الحالة المالية: (آمنة / حرجة / مستقرة) مع توضيح السبب في سطر واحد.
      تحليل الاستهلاك: اذكر معدل الصرف اليومي بدقة (الصرف ÷ الأيام).
      التوقع: اذكر التاريخ المتوقع لنفاذ الميزانية بناءً على المعدل الحالي.
      نصيحة ذكية: اقترح إجراءً ملموساً لتقليل الصرف.

      ملاحظة هامة جداً: تأكد من إكمال كل قسم بالكامل وعدم قطع النص في المنتصف. ممنوع استخدام اللغة الإنجليزية.`,
      config: {
        temperature: 0.5,
        maxOutputTokens: 1500,
      }
    });
    return response.text?.trim() || "البيانات الحالية غير كافية للتنبؤ بدقة.";
  } catch (error) {
    return `ERROR: ${handleApiError(error)}`;
  }
};
