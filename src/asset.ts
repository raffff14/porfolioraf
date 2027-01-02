/** Path to a file in public/, with the GitHub Pages base path added. */
export const asset = (path: string) => import.meta.env.BASE_URL + path;
