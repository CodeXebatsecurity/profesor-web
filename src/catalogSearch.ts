export const normalizeCatalogSearch = (value: string) => value.trim().toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i')
