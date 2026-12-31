import { formatLunarDate, getLunarDate, getLunarYearName } from '../src/utils/lunar-date';

/** "2023-04-01" to "11/2 nhuận Quý Mão" */
const lunar = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  const found = getLunarDate(year, month, day);
  return found && `${found.day}/${found.month}${found.leap ? ' nhuận' : ''} ${getLunarYearName(found.year)}`;
};

describe('getLunarDate', () => {
  it.each([
    // Ho Ngoc Duc, "Computing the Vietnamese lunar calendar"
    ['1984-01-03', '1/12 Quý Hợi'],
    ['1984-02-02', '1/1 Giáp Tý'],
    ['1984-11-23', '1/11 Giáp Tý'],
    ['1985-12-12', '1/11 Ất Sửu'],
    // Báo Nhân Dân: a day before the Chinese calendar
    ['2006-06-25', '1/6 Bính Tuất'],
    ['2007-02-17', '1/1 Đinh Hợi'],
    ['2030-02-02', '1/1 Canh Tuất'],
    ['2053-02-18', '1/1 Quý Dậu'],
    // The North's Tết of 1968, the first year of UTC+7
    ['1968-01-29', '1/1 Mậu Thân'],
    ['1969-02-16', '1/1 Kỷ Dậu'],
    ['2024-02-10', '1/1 Giáp Thìn'],
    ['2026-12-31', '23/11 Bính Ngọ'],
  ])('reads %s as %s, like published Vietnamese calendars', (date, expected) => {
    expect(lunar(date)).toBe(expected);
  });

  it('puts the leap month where the Vietnamese calendar has it', () => {
    // 1985: a month away from the Chinese calendar, which had its leap month in 1984
    expect(lunar('1985-01-21')).toBe('1/1 Ất Sửu');
    expect(lunar('1985-03-20')).toBe('29/2 Ất Sửu');
    expect(lunar('1985-03-21')).toBe('1/2 nhuận Ất Sửu');
    expect(lunar('1985-04-19')).toBe('30/2 nhuận Ất Sửu');
    expect(lunar('1985-04-20')).toBe('1/3 Ất Sửu');
    // 1987: leap 7th month, while China's was the 6th
    expect(lunar('1987-08-01')).toBe('7/7 Đinh Mão');
    expect(lunar('1987-08-24')).toBe('1/7 nhuận Đinh Mão');
    expect(lunar('1987-09-22')).toBe('30/7 nhuận Đinh Mão');
    expect(lunar('1987-09-23')).toBe('1/8 Đinh Mão');
    expect(lunar('2023-04-01')).toBe('11/2 nhuận Quý Mão');
    expect(lunar('2033-12-22')).toBe('1/11 nhuận Quý Sửu');
  });

  it('follows the Chinese calendar before 1968', () => {
    expect(lunar('1954-02-03')).toBe('1/1 Giáp Ngọ');
    expect(lunar('1922-06-25')).toBe('1/5 nhuận Nhâm Tuất');
    expect(lunar('1917-03-23')).toBe('1/2 nhuận Đinh Tỵ');
    expect(lunar('1896-02-13')).toBe('1/1 Bính Thân');
    // A month printed a day after the new moon worked out today
    expect(lunar('1906-04-23')).toBe('30/3 Bính Ngọ');
    expect(lunar('1906-04-24')).toBe('1/4 Bính Ngọ');
  });

  it('never skips or repeats a day, across the change of time zone too', () => {
    const days = (from: number, to: number) => {
      let previous: { day: number; month: number } | undefined;
      for (let time = Date.UTC(from, 0, 1); time < Date.UTC(to, 0, 1); time += 86_400_000) {
        const date = new Date(time);
        const now = getLunarDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
        if (!now) throw new Error(`No lunar date for ${date.toISOString()}`);
        if (previous && now.day !== previous.day + 1 && !(now.day === 1 && previous.day >= 29))
          throw new Error(`${date.toISOString()}: ${JSON.stringify(previous)} to ${JSON.stringify(now)}`);
        previous = now;
      }
    };
    expect(() => days(1965, 1971)).not.toThrow();
    expect(() => days(2020, 2035)).not.toThrow();
  });

  it('gives nothing outside the years it is right for', () => {
    expect(getLunarDate(1812, 12, 31)).toBeUndefined();
    expect(getLunarDate(2101, 1, 1)).toBeUndefined();
  });

  it('writes the date the Vietnamese way', () => {
    expect(formatLunarDate({ day: 15, month: 2, leap: true, year: 2023 })).toBe('15 tháng 2 nhuận, Quý Mão');
    expect(formatLunarDate({ day: 8, month: 3, leap: false, year: 2024 })).toBe('8 tháng 3, Giáp Thìn');
  });
});
