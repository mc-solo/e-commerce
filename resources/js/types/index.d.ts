import { LucideIcon } from 'lucide-react';
import type { Config } from 'ziggy-js';

export interface Auth {
  user: User;
}

export interface BreadcrumbItem {
  title: string;
  href: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export interface NavItem {
  id?: string;
  name: string;
  href: string;
  icon?: LucideIcon | null;
  isActive?: boolean;
  subcategories?: {
    id: string;
    name: string;
    href: string;
    icon?: LucideIcon | null;
  }[];
}

export interface SharedData {
  name: string;
  telegram: { client_id: number | null; nonce: string | null };
  quote: { message: string; author: string };
  auth: Auth;
  ziggy: Config & { location: string };
  sidebarOpen: boolean;
  [key: string]: unknown;
}

export interface User {
  id: number;
  name: string | null;
  email: string | null;
  phone_number: string | null;
  avatar?: string;
  email_verified_at: string | null;
  created_at: string;
  updated_at: string;
  roles?: Role[];
  [key: string]: unknown; // This allows for additional properties...
}

export interface Role {
  id: number;
  name: String;
}


export type HomePageProps = {
  users: {
    data: Array<{
      id: number;
      name: string;
      email: string;
      phone_number?: string;
      roles: Array<{
        id: number;
        name: string;
      }>;
    }>;
    current_page: number;
    first_page_url: string;
    from: number;
    last_page: number;
    last_page_url: string;
    links: Array<{
      url: string | null;
      label: string;
      active: boolean;
    }>;
    next_page_url: string | null;
    path: string;
    per_page: number;
    prev_page_url: string | null;
    to: number;
    total: number;
  };
  roles: Array<{
    id: number;
    name: string;
  }>;
}


export interface UserFormData {
  name: string;
  email: string;
  phone: string;
  password: string;
  password_confirmation: string;
  role_id: string;
}

export interface Product {
  id: number;
  slug?: string | null;
  public_id?: string | null;
  url?: string | null;
  title: string;
  price: number;
  images: Array<{ url: string }>;
  brand?: string;
  location?: string;
  sales: number;
  stock: number;
}

export interface Order {
  id: string;
  customer: string;
  date: string;
  amount: number;
  status: "Pending" | "Shipped" | "Delivered";
}
