export const NOTEBOOK_PAGE_TYPES = {
  tracker: { label: 'Tracker', icon: 'target', desc: 'Registros e acompanhamento diário' },
  diary: { label: 'Diário', icon: 'heart', desc: 'Textos, pensamentos e memórias' },
  finance: { label: 'Finanças', icon: 'wallet', desc: 'Entradas, saídas e planejamento' },
  reading: { label: 'Leitura', icon: 'books', desc: 'Livros, progresso e avaliações' },
  goals: { label: 'Metas', icon: 'target', desc: 'Objetivos e pequenos passos' },
  gallery: { label: 'Galeria', icon: 'image', desc: 'Fotos e lembranças' },
  notes: { label: 'Notas', icon: 'edit', desc: 'Anotações livres' }
};

export function getPageType(type) {
  return NOTEBOOK_PAGE_TYPES[type] || NOTEBOOK_PAGE_TYPES.notes;
}
