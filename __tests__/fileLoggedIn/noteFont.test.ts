import { NOTE_FONT, noteTextStyle } from '@/features/fileLoggedIn/noteFont';

describe('noteTextStyle', () => {
  it('uses the regular face for normal and medium weights', () => {
    expect(noteTextStyle({ fontSize: 12 }).fontFamily).toBe(NOTE_FONT.regular);
    expect(noteTextStyle({ fontWeight: '500' }).fontFamily).toBe(NOTE_FONT.regular);
  });

  it('uses the bold face from 600 up (the web uses 600 and 700 alike)', () => {
    expect(noteTextStyle({ fontWeight: '600' }).fontFamily).toBe(NOTE_FONT.bold);
    expect(noteTextStyle({ fontWeight: '700' }).fontFamily).toBe(NOTE_FONT.bold);
    expect(noteTextStyle({ fontWeight: 'bold' }).fontFamily).toBe(NOTE_FONT.bold);
  });

  it('drops fontWeight so the platform does not fake bold on top, and keeps other style', () => {
    const out = noteTextStyle([{ fontSize: 14, color: 'red' }, { fontWeight: '700' }]);
    expect(out).toMatchObject({ fontSize: 14, color: 'red' });
    expect(out.fontWeight).toBeUndefined();
  });
});
