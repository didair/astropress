export interface WpCurrentUser {
  id: number;
  username: string;
  email: string;
  name: string;
  displayName: string;
  firstName: string;
  lastName: string;
  roles: string[];
  capabilities: string[];
  avatarUrls: Record<string, string>;
}

export interface WpNonce {
  action: string;
  value: string;
}

export interface WpAuthContext {
  loggedIn: boolean;
  user: WpCurrentUser | null;
  nonce: WpNonce;
  restNonce: string;
  loginUrl: string;
  logoutUrl: string;
  lostPasswordUrl: string;
  registerUrl: string;
  woocommerce?: WpWooCommerceAuthContext | null;
}

export interface WpWooCommerceCustomerAddress {
  firstName?: string;
  lastName?: string;
  company?: string;
  address1?: string;
  address2?: string;
  city?: string;
  postcode?: string;
  country?: string;
  state?: string;
  email?: string;
  phone?: string;
  [key: string]: unknown;
}

export interface WpWooCommerceCustomer {
  id: number;
  username?: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  dateCreated?: string | null;
  dateModified?: string | null;
  isPayingCustomer?: boolean;
  avatarUrl?: string;
  billing: WpWooCommerceCustomerAddress;
  shipping: WpWooCommerceCustomerAddress;
}

export interface WpWooCommerceAuthContext {
  active: boolean;
  customer: WpWooCommerceCustomer | null;
  myAccountUrl: string;
  cartUrl: string;
  checkoutUrl: string;
  storeApiNonce: string;
}

export interface AuthContextOptions {
  action?: string;
  redirectTo?: string;
}

export interface WpPasswordCredentials {
  email?: string;
  username?: string;
  login?: string;
  password: string;
  remember?: boolean;
  redirectTo?: string;
}

export interface WpPasswordResetRequest {
  email?: string;
  username?: string;
  login?: string;
}

export interface WpPasswordReset {
  login: string;
  key: string;
  password: string;
}

export interface WpUserRegistration {
  email: string;
  password: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  remember?: boolean;
  signIn?: boolean;
  redirectTo?: string;
}

export interface WpUserRegistrationResult {
  ok: true;
  user: WpCurrentUser;
  auth: WpAuthContext;
}

export interface WpAuthMessageResult {
  ok: true;
  message: string;
}
