/** Görev verenlerin adları (görev metinleri ve misafir tanımları aynı yerden okur). */
export const GIVER_NAMES: Record<string, string> = {
  nine: 'Nane Nine',
  diken: 'Postacı Diken',
  pamuk: 'Pamuk Teyze',
  virak: 'Gezgin Vırak',
  findik: 'Oduncu Fındık',
  bilge: 'Bilge Baykuş',
  mirnav: 'Mırnav',
};

export const giverName = (id: string): string => GIVER_NAMES[id] ?? id;
