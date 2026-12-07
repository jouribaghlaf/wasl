import { describe, expect, it } from 'vitest';
import { lightStem, normalizeArabic, stems, tokenize } from '@/engine/normalize';
import { extractConcepts, deriveSignals, serviceLink } from '@/engine/concepts';

describe('Arabic normalisation', () => {
  it('removes diacritics and tatweel and unifies letter variants', () => {
    expect(normalizeArabic('تَأخّـــرَتْ الحافلةُ')).toBe(normalizeArabic('تاخرت الحافله'));
    expect(normalizeArabic('إلى أين؟')).toContain('الي');
  });
  it('converts Arabic-Indic digits', () => {
    expect(normalizeArabic('المخيم ١١٢')).toContain('112');
  });
  it('tokenises and lightly stems', () => {
    expect(tokenize('الحافلة لم تصل!')).toEqual(expect.arrayContaining(['الحافله']));
    expect(lightStem('والحافلات').length).toBeLessThan('والحافلات'.length);
    expect(stems('الوجبات المتأخرة').length).toBe(2);
  });
});

describe('concepts, signals and the service-dependency graph', () => {
  it('extracts operational concepts from free text', () => {
    const c = extractConcepts('الحافلة تأخرت ولم تصل في موعدها');
    expect(c).toEqual(expect.arrayContaining(['bus']));
  });
  it('links different categories through causal service edges', () => {
    const transport = deriveSignals(extractConcepts('تأخرت الحافلة ساعة كاملة'), 'transport');
    const catering = deriveSignals(extractConcepts('فاتتنا وجبة الغداء ولم نستلمها'), 'catering');
    const link = serviceLink(transport, catering);
    expect(link.strength).toBeGreaterThan(0);
  });
  it('treats a broken device as equipment failure, not a communication failure', () => {
    const hvac = deriveSignals(extractConcepts('المكيف لا يعمل والحرارة عالية'), 'housing');
    expect(hvac).toContain('hvac_failure');
    expect(hvac).not.toContain('comms_failure');
  });
  it('gives only a weak two-hop link between indirectly related services', () => {
    const comms = deriveSignals(extractConcepts('الرسائل تصل بلغة غير مفهومة'), 'communication');
    const hvac = deriveSignals(extractConcepts('المكيف لا يعمل والحرارة عالية'), 'housing');
    expect(serviceLink(comms, hvac).strength).toBe(0.5);
  });
  it('does not link unrelated services', () => {
    const cleaning = deriveSignals(extractConcepts('دورات المياه غير نظيفة'), 'cleaning');
    const schedule = deriveSignals(extractConcepts('تعارض في جدول التفويج'), 'organization');
    expect(serviceLink(cleaning, schedule).strength).toBe(0);
  });
});
