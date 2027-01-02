/** "best_cafes_in_singapore" becomes "Best cafes in Singapore". */
export function caption(name: string) {
  const text = name.replace(/_/g, ' ').replace(/\b(singapore|korean|japanese|indian|halal|turkish)\b/g, (w) => w[0].toUpperCase() + w.slice(1));
  return text[0].toUpperCase() + text.slice(1);
}
