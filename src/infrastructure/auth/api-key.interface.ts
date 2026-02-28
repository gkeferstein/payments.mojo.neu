/**
 * API Key Interface
 */

export interface ApiKey {
  id: string;
  name: string;
  description?: string;
  key_hash: string;
  key_prefix: string;
  channel?: string;
  // ✅ api_keys table has NO role or tenant_id - these are managed via tenant_api_keys
  is_active: boolean;
  expires_at?: Date;
  usage_count: number;
  last_used_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface CreateApiKeyInput {
  name: string;
  description?: string;
  channel?: string;
  expires_at?: Date;
}

export interface CreateApiKeyResult {
  id: string;
  api_key: string; // Only returned once on creation!
  key_prefix: string;
  name: string;
  channel?: string;
  role: 'platform_admin' | 'tenant_admin';
  created_at: Date;
}
