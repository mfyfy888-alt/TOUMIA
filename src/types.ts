import type { OrderStatus } from './shared/orders';

export interface ProductVariantDTO {
  id: number;
  productId: number;
  name: string;
  price: number;
  isAvailable: boolean;
  sortOrder: number;
}

export interface AddonDTO {
  id: number;
  name: string;
  price: number;
  isAvailable: boolean;
  createdAt?: string;
}

export interface ProductAddonDTO {
  addonId: number;
  name: string;
  price: number;
  isAvailable: boolean;
  isRequired: boolean;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  discountPrice: number | null;
  imageUrl: string;
  extraImages: string[];
  categoryId: number | null;
  category: string;
  isAvailable: boolean;
  isBestSeller: boolean;
  isNew: boolean;
  preparationTime: string;
  sortOrder: number;
  variants: ProductVariantDTO[];
  addons: ProductAddonDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface CategoryDTO {
  id: number;
  name: string;
  nameEn: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface DeliveryZoneDTO {
  id: number;
  name: string;
  fee: number;
  minOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface RestaurantSettingsDTO {
  id: number;
  restaurantName: string;
  tagline: string;
  phone: string;
  address: string;
  openingHours: string;
  defaultDeliveryFee: number;
  minOrderAmount: number;
  updatedAt: string;
}

export interface CustomerProfileDTO {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  defaultAddress: string;
  defaultArea: string;
  createdAt: string;
  updatedAt: string;
}

export interface SelectedAddonItem {
  id: number;
  name: string;
  price: number;
}

export interface CartItem {
  cartKey: string;
  productId: number;
  name: string;
  unitPrice: number;
  imageUrl: string;
  quantity: number;
  isAvailable: boolean;
  variantId?: number | null;
  variantName?: string | null;
  addons: SelectedAddonItem[];
}

export interface OrderItem {
  id: number;
  productId: number | null;
  productName: string;
  variantName?: string | null;
  variantPrice?: number | null;
  addons?: SelectedAddonItem[];
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface PublicOrder {
  orderNumber: string;
  customerName: string;
  area: string;
  notes: string;
  deliveryFee?: number;
  totalPrice: number;
  paymentMethod: string;
  status: OrderStatus;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'menu'; categoryId?: number }
  | { page: 'product'; productId?: number }
  | { page: 'cart' }
  | { page: 'checkout' }
  | { page: 'track'; orderNumber?: string; phone?: string }
  | { page: 'offers' }
  | { page: 'about' }
  | { page: 'contact' }
  | { page: 'login' }
  | { page: 'signup' }
  | { page: 'profile' }
  | { page: 'not_found' };

export type { OrderStatus };
