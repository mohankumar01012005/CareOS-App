import { tabSlots } from '@/components/navigation/tab-slots';

describe('places in the floating tab bar', () => {
  // Room inside the bar on phones 320, 360 and 412 dp wide.
  it.each([218, 258, 310])('%i dp: fills the bar, no gaps, every tab big enough for a finger', (room) => {
    for (const active of [-1, 0, 1, 2, 3]) {
      const slots = tabSlots(room, 4, active);
      slots.forEach((s, i) => {
        expect(s.width).toBeGreaterThanOrEqual(48);
        expect(s.x).toBeCloseTo(i ? slots[i - 1].x + slots[i - 1].width : 0);
      });
      expect(slots[3].x + slots[3].width).toBeCloseTo(room);
    }
  });
});
