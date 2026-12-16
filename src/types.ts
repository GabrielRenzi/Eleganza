export type Photo = {
  id: string;
  filename: string;
  originalName: string;
};

export type Category = {
  id: string;
  name: string;
  createdAt: string;
};

export type Piece = {
  id: string;
  categoryId: string;
  name: string;
  price: number | null;
  notes: string;
  photos: Photo[];
  createdAt: string;
  updatedAt: string;
};

export type Settings = {
  askName: boolean;
  askPrice: boolean;
  askNotes: boolean;
};

export type Catalog = {
  categories: Category[];
  pieces: Piece[];
  settings: Settings;
};
