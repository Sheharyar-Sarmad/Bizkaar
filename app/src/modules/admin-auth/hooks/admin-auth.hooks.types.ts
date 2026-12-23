export interface AdminRegistrationInput {
  accountName: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
}

export interface AdminAccountData {
  id: string;
  accountName: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
}

export interface AdminSessionData {
  account: AdminAccountData;
  session: {
    expiresAt: string;
  };
}

export interface AdminSignInData {
  account: AdminAccountData;
  session: {
    expiresAt: string;
  };
}

export interface AdminSignUpData {
  account: AdminAccountData;
}