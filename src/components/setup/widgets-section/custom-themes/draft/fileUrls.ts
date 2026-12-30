/**
 * Object URLs of picked files, one per file. They live until the editor
 * closes: Undo can bring a file back long after another replaced it.
 */
export const createFileUrls = () => {
  const urls = new Map<Blob, string>();

  return {
    urlOf: (file: Blob): string => {
      let url = urls.get(file);

      if (!url) {
        url = URL.createObjectURL(file);
        urls.set(file, url);
      }

      return url;
    },
    revokeAll: () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    },
  };
};
