// A made-up save, built field by field, so no real save has to live in the repository.
export function fakeSave(words: Record<number, number>): Uint8Array {
  const out: number[] = [...Buffer.from('GVAS')];
  const str = (s: string) => {
    u32(s.length + 1);
    out.push(...Buffer.from(s), 0);
  };
  const u32 = (n: number) => out.push(n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255);
  const prop = (name: string, type: string, index: number, value: number) => {
    str(name);
    str(type);
    u32(4);
    u32(index);
    out.push(0);
    u32(value);
  };
  prop('Month', 'IntProperty', 0, 6);
  prop('Day', 'IntProperty', 0, 9);
  str('ECldTimeZone::Night');
  prop('PlayerLevel', 'UInt32Property', 0, 17);
  prop('PlayTime', 'UInt32Property', 0, 3000);
  for (const [i, v] of Object.entries(words)) prop('SaveDataArea', 'UInt32Property', Number(i), v);
  while (out.length < 1100) out.push(0);
  return Uint8Array.from(out);
}
