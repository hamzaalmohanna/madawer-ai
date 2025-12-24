
import { Commitment, BonusItem, LumpSumExpense } from './types';

export const INITIAL_COMMITMENTS: Commitment[] = [
  { id: '1', category: 'الادخار', item: 'فائض الاستثمار (الهدف)', amount: 300.0, notes: 'يُحول فوراً ولا يُلمس لضمان مستقبلك.', isEstimated: false },
  { id: '2', category: 'الالتزامات', item: 'إجمالي أقساط القروض', amount: 898.0, notes: 'الاستقطاعات البنكية المباشرة.', isEstimated: false },
  { id: '3', category: 'الالتزامات', item: 'أقساط ديما', amount: 90.0, notes: 'ينتهي في شهر يناير 2026.', isEstimated: false },
  { id: '4', category: 'الأسرة والعمالة', item: 'مصروف الزوجة', amount: 110.0, notes: 'مصروف ثابت.', isEstimated: false },
  { id: '5', category: 'الأسرة والعمالة', item: 'معاش العاملة + السائق', amount: 180.0, notes: '(عاملة 135 + سائق 45).', isEstimated: false },
  { id: '6', category: 'الأسرة والعمالة', item: 'روضة "خوخه"', amount: 140.0, notes: 'ينتهي في مارس 2026.', isEstimated: false },
  { id: '7', category: 'احتياجات الأطفال', item: 'حفاضات + وايبس + حليب', amount: 45.0, notes: 'ميزانية استهلاكية شهرية متغيرة.', isEstimated: true },
  { id: '8', category: 'احتياجات الأطفال', item: 'طلعات العيال', amount: 40.0, notes: 'ميزانية ترفيهية متغيرة.', isEstimated: true },
  { id: '9', category: 'احتياجات الأطفال', item: 'طوارئ ومعدات أطفال', amount: 50.0, notes: 'أدوية أو أي مستلزمات مفاجئة.', isEstimated: true },
  { id: '10', category: 'المعيشة والبيت', item: 'الجمعية التعاونية', amount: 250.0, notes: 'ميزانية المنزل الأساسية متغيرة.', isEstimated: true },
  { id: '11', category: 'المعيشة والبيت', item: 'المصبغة', amount: 30.0, notes: 'شاملة الغسيل الأسبوعي متغيرة.', isEstimated: true },
  { id: '12', category: 'المعيشة والبيت', item: 'البانزين (تقديري)', amount: 25.0, notes: 'بناءً على معدل صرفك المعتاد متغيرة.', isEstimated: true },
  { id: '13', category: 'المعيشة والبيت', item: 'اشتراكات ومكملات', amount: 63.4, notes: '(36.7 اشتراكات + 26.7 مكملات) متغيرة.', isEstimated: true },
];

export const BONUSES: BonusItem[] = [
  { id: 'b1', name: 'بونص سنوي', amount: 2600.0 },
  { id: 'b2', name: 'مكافأة التقرير السنوي', amount: 2500.0 },
  { id: 'b3', name: 'أعمال ممتازة', amount: 3500.0 },
];

export const LUMP_SUM_EXPENSES: LumpSumExpense[] = [
  { id: 'l1', name: 'معهد حسون', amount: 660.0, occurrence: 'سنوياً' },
  { id: 'l2', name: 'حضانة خوخة', amount: 700.0, occurrence: 'سنوياً' },
];
