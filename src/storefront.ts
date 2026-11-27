export const storefrontSections = {
  brand: {
    title: 'Identitas Toko', description: 'Logo dan nama yang muncul di header dan footer.',
    image: { label: 'Logo toko', fallback: '/mark.svg' },
    fields: [
      { key: 'name', label: 'Nama utama', fallback: 'ZEXX', max: 22, required: true },
      { key: 'accent', label: 'Lanjutan nama (warna aksen)', fallback: 'STORE', max: 22 },
      { key: 'tagline', label: 'Teks kecil di bawah logo', fallback: 'DIGITAL GOODS', max: 35 },
    ],
  },
  hero: {
    title: 'Banner Beranda', description: 'Gambar dan teks utama di bagian atas beranda.',
    image: { label: 'Gambar banner', fallback: '/img/arena.webp' },
    fields: [
      { key: 'eyebrow', label: 'Label di atas judul', fallback: 'PUSAT PRODUK DIGITAL', max: 45 },
      { key: 'title', label: 'Judul utama', fallback: 'Top Up Gampang,', max: 70, required: true },
      { key: 'accent', label: 'Baris judul berwarna', fallback: 'Main Tanpa Batas.', max: 70 },
      { key: 'description', label: 'Deskripsi banner', fallback: 'Top up game favorit dan belanja produk digital dalam satu tempat. Bayar pakai QRIS, tanpa ribet.', max: 280, multiline: true },
      { key: 'shopButton', label: 'Tombol menuju katalog', fallback: 'Jelajahi Produk', max: 30, required: true },
      { key: 'chatButton', label: 'Tombol bantuan', fallback: 'Hubungi CS', max: 30, required: true },
      { key: 'tag', label: 'Label kecil di sisi banner', fallback: 'GAME READY', max: 24 },
    ],
  },
  catalog: {
    title: 'Katalog Produk', description: 'Judul dan deskripsi di atas daftar produk.',
    fields: [
      { key: 'eyebrow', label: 'Label di atas judul', fallback: 'SHOP / KATALOG', max: 45 },
      { key: 'title', label: 'Judul katalog', fallback: 'Jelajahi Produk', max: 70, required: true },
      { key: 'description', label: 'Deskripsi katalog', fallback: 'Temukan top up game, voucher, dan kebutuhan digitalmu.', max: 280, multiline: true },
    ],
  },
  footer: {
    title: 'Footer', description: 'Teks yang muncul di bagian bawah toko.',
    fields: [
      { key: 'description', label: 'Deskripsi footer', fallback: 'Top up dan produk digital, dalam satu tempat.', max: 280, multiline: true },
    ],
  },
};

export const storefrontDefaults = Object.fromEntries(Object.entries(storefrontSections).map(([id, section]) => [
  id,
  { ...Object.fromEntries(section.fields.map(({ key, fallback }) => [key, fallback])), image: 'image' in section ? section.image.fallback : null },
]));

export const maxDeviceOptions = 12;
export const maxDeviceName = 50;
export const maxOrderQuantity = 20;
export const maxUnitPrice = 50000000;

export function deviceUnitPrice(product: { price: number; devicePrices?: Record<string, number> }, name: string) {
  const prices = product.devicePrices;
  return prices && Object.hasOwn(prices, name) ? prices[name] : product.price;
}
