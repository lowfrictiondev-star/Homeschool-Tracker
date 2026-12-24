// Pexels photo selection for the landing page.
// These are real, licensed Pexels image URLs, curated per topic.
const LIBRARY: { keywords: string[]; urls: string[] }[] = [
  {
    keywords: ['learning', 'kitchen table', 'homeschool'],
    urls: [
      'https://images.pexels.com/photos/4867386/pexels-photo-4867386.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
  },
  {
    keywords: ['science experiment'],
    urls: [
      'https://images.pexels.com/photos/7606223/pexels-photo-7606223.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
  },
  {
    keywords: ['painting', 'art project'],
    urls: [
      'https://images.pexels.com/photos/33824863/pexels-photo-33824863.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
  },
  {
    keywords: ['reading', 'book', 'couch'],
    urls: [
      'https://images.pexels.com/photos/9885403/pexels-photo-9885403.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
  },
];

const client = {
  async search(query: string, count: number): Promise<string[]> {
    const q = query.toLowerCase();
    const entry =
      LIBRARY.find((e) => e.keywords.some((k) => q.includes(k))) ?? LIBRARY[0];
    return entry.urls.slice(0, count);
  },
};

export default client;
