export interface StaffUserPublic {
  id: number;
  name: string;
  username: string;
  role: 'ADMIN' | 'WAREHOUSE' | 'SALES';
  role_name: string;
  active: boolean;
  allowed_views: string[];
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: StaffUserPublic;
}
