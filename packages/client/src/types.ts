import type { OrderStatus } from '@aircourier/core';

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'failed';

export interface Profile {
  id: string;
  display_alias: string;
  avatar_path: string | null;
  bio: string | null;
  home_country: string | null;
  identity_status: VerificationStatus;
  stripe_account_id: string | null;
  payouts_enabled: boolean;
  is_admin: boolean;
  rating_sum: number;
  rating_count: number;
  completed_deliveries: number;
}

export interface PrivateProfile {
  id: string;
  full_name: string | null;
  phone: string | null;
}

export type PublicProfile = Pick<Profile, 'id' | 'display_alias' | 'avatar_path' | 'identity_status' | 'rating_sum' | 'rating_count' | 'completed_deliveries'>;

export interface Trip {
  id: string;
  traveller_id: string;
  origin: string;
  destination: string;
  departs_on: string;
  arrives_on: string;
  capacity_kg: number;
  used_kg: number;
  committed_value_cents: number;
  traveller_fee_cents: number;
  status: 'open' | 'full' | 'departed' | 'completed' | 'cancelled';
  created_at: string;
  traveller?: PublicProfile;
}

export interface Request {
  id: string;
  buyer_id: string;
  origin: string;
  destination: string;
  item_name: string;
  product_url: string | null;
  category: string;
  item_value_cents: number;
  weight_kg: number;
  needed_by: string | null;
  max_traveller_fee_cents: number | null;
  status: 'open' | 'matched' | 'cancelled' | 'expired';
  created_at: string;
  buyer?: PublicProfile;
}

export interface Order {
  id: string;
  request_id: string;
  trip_id: string;
  buyer_id: string;
  traveller_id: string;
  status: OrderStatus;
  item_value_cents: number;
  weight_kg: number;
  traveller_fee_cents: number;
  platform_fee_cents: number;
  buyer_total_cents: number;
  retailer_tracking: string | null;
  local_tracking: string | null;
  delivered_at: string | null;
  auto_release_at: string | null;
  created_at: string;
  updated_at: string;
  request?: Pick<Request, 'item_name' | 'category' | 'product_url'>;
  trip?: Pick<Trip, 'origin' | 'destination' | 'departs_on' | 'arrives_on'>;
  buyer?: PublicProfile;
  traveller?: PublicProfile;
}

export interface OrderEvent {
  id: number;
  order_id: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  actor_role: string;
  note: string | null;
  created_at: string;
}

export interface Message {
  id: number;
  order_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface Review {
  id: string;
  order_id: string;
  reviewer_id: string;
  reviewee_id: string;
  stars: number;
  comment: string | null;
  revealed: boolean;
  created_at: string;
}
