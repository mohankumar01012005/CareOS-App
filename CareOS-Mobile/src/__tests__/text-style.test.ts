import { textStyle } from '@/components/ui/AppText';
import { Fonts } from '@/constants/theme';

describe('text style per language', () => {
  it('uses our own font for English and Hindi', () => {
    for (const language of [null, 'en', 'hi'] as const) {
      expect(textStyle('heading', language)).toMatchObject({ fontFamily: Fonts.bold, fontSize: 20, lineHeight: 28 });
    }
  });

  it("uses the phone's font with a real bold and taller lines for Telugu, Tamil and Kannada", () => {
    for (const language of ['te', 'ta', 'kn'] as const) {
      const style = textStyle('heading', language);
      expect(style).toMatchObject({ fontWeight: '700', fontSize: 20 });
      expect(style.lineHeight).toBeCloseTo(32.2);
      expect(style.fontFamily).toBeUndefined();
    }
  });

  it('grows with the large text setting', () => {
    expect(textStyle('body', 'en', 1.5)).toMatchObject({ fontSize: 24, lineHeight: 36 });
  });
});
