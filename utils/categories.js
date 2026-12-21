/** Display label of a booking category: own categories have a label, pack categories a translation. */
export const catLabel = (company, key, t) => company?.profile?.customCategories?.[key] || t(`cat_${key}`);
